import crypto from 'node:crypto';
import type Stripe from 'stripe';
import { env } from '../../config/env.js';
import { Funding } from '../../models/Funding.js';
import { ApiError } from '../../utils/ApiError.js';
import type { AuthUser } from '../../types/index.js';
import { getStripe, mapStripeError } from './stripe.client.js';
import { evaluateSession, toMinorUnits } from './payment.verify.js';

export const MIN_AMOUNT = 1;
export const MAX_AMOUNT = 100_000;

export async function initiatePayment(user: AuthUser, amount: number) {
  const stripe = getStripe(); // fail fast (503) before any record is created
  const currency = env.STRIPE_CURRENCY;
  const transactionId = `LF-${Date.now()}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

  const payment = await Funding.create({
    user: user.id,
    userName: user.name,
    userEmail: user.email,
    amount,
    currency: currency.toUpperCase(),
    paymentGateway: 'stripe',
    transactionId,
    paymentStatus: 'pending',
  });

  try {
    const base = env.frontendUrl;
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      client_reference_id: transactionId,
      customer_email: user.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: toMinorUnits(amount, currency),
            product_data: { name: 'LifeFlow funding contribution' },
          },
        },
      ],
      metadata: { transactionId, userId: user.id },
      payment_intent_data: { metadata: { transactionId } },
      success_url: `${base}/dashboard/funding?status=success&tran_id=${transactionId}`,
      cancel_url: `${base}/dashboard/funding?status=canceled&tran_id=${transactionId}`,
    });
    if (!session.url) throw new ApiError(502, 'Stripe did not return a checkout URL');
    await Funding.updateOne({ _id: payment._id }, { $set: { stripeSessionId: session.id } });
    return { gatewayUrl: session.url, transactionId };
  } catch (err) {
    await Funding.updateOne({ _id: payment._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed' } });
    throw mapStripeError(err);
  }
}

export type SettleOutcome = 'success' | 'already_processed' | 'pending' | 'invalid' | 'not_found' | 'duplicate';

/**
 * Idempotent, server-verified completion, used by both the browser "confirm" call and the
 * signed webhook. A redirect alone never marks a payment successful: the session is always
 * re-checked against the amount, currency and transaction we stored.
 */
export async function settleSession(session: Stripe.Checkout.Session): Promise<{ outcome: SettleOutcome; transactionId?: string }> {
  const transactionId = session.client_reference_id ?? session.metadata?.transactionId ?? undefined;
  if (!transactionId) return { outcome: 'not_found' };

  const payment = await Funding.findOne({ transactionId });
  if (!payment) return { outcome: 'not_found', transactionId };
  if (payment.paymentStatus === 'success') return { outcome: 'already_processed', transactionId };

  if (session.payment_status !== 'paid') {
    if (session.status === 'expired') {
      await Funding.updateOne({ _id: payment._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed' } });
      return { outcome: 'invalid', transactionId };
    }
    return { outcome: 'pending', transactionId }; // still open, or an async method awaiting funds
  }

  const verdict = evaluateSession(
    { transactionId, sessionId: payment.stripeSessionId ?? '', amount: payment.amount, currency: payment.currency },
    session,
  );
  const intentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  const summary = { sessionId: session.id, paymentIntent: intentId, amountTotal: session.amount_total, currency: session.currency, paymentStatus: session.payment_status };

  if (!verdict.ok) {
    await Funding.updateOne(
      { _id: payment._id, paymentStatus: { $ne: 'success' } },
      { $set: { paymentStatus: 'failed', validationData: { ...summary, rejectedReason: verdict.reason } } },
    );
    return { outcome: 'invalid', transactionId };
  }

  try {
    const updated = await Funding.findOneAndUpdate(
      { _id: payment._id, paymentStatus: { $ne: 'success' } },
      { $set: { paymentStatus: 'success', paymentIntentId: intentId, validationData: summary, paidAt: new Date() } },
      { new: true },
    );
    return { outcome: updated ? 'success' : 'already_processed', transactionId };
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return { outcome: 'duplicate', transactionId };
    throw err;
  }
}

/** Marks a still-pending payment as failed (async payment failure / expiry). Never touches a successful one. */
export async function failPending(transactionId: string | undefined) {
  if (!transactionId) return;
  await Funding.updateOne({ transactionId, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed' } });
}

const view = (p: { transactionId: string; amount: number; currency: string; paymentStatus: string; paidAt?: Date | null }) => ({
  transactionId: p.transactionId,
  amount: p.amount,
  currency: p.currency,
  paymentStatus: p.paymentStatus,
  paidAt: p.paidAt ?? null,
});

/** Called by the frontend after Stripe redirects back: re-verifies directly with Stripe, then reports the stored status. */
export async function confirmPayment(user: AuthUser, transactionId: string) {
  const payment = await Funding.findOne({ transactionId, user: user.id });
  if (!payment) throw new ApiError(404, 'Payment not found');
  if (payment.paymentStatus !== 'success' && payment.stripeSessionId) {
    try {
      const session = await getStripe().checkout.sessions.retrieve(payment.stripeSessionId);
      await settleSession(session);
    } catch (err) {
      throw mapStripeError(err);
    }
  }
  const fresh = await Funding.findById(payment._id).lean();
  return view(fresh!);
}

/** The user left Stripe Checkout without paying. Only the owner's still-pending payment is affected. */
export async function cancelPayment(user: AuthUser, transactionId: string) {
  await Funding.updateOne({ transactionId, user: user.id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'canceled' } });
  const p = await Funding.findOne({ transactionId, user: user.id }).lean();
  if (!p) throw new ApiError(404, 'Payment not found');
  return view(p);
}

export async function getStatus(user: AuthUser, transactionId: string) {
  const p = await Funding.findOne({ transactionId }).lean();
  if (!p || (String(p.user) !== user.id && user.role === 'donor')) throw new ApiError(404, 'Payment not found');
  return view(p);
}

/**
 * Webhook-free safety net: re-checks the caller's recent unfinished payments directly with Stripe,
 * so a payment completed in a tab that was closed before the redirect is still recorded.
 * Failures are ignored here (the next call retries).
 */
export async function reconcilePending(userId: string): Promise<void> {
  if (!env.STRIPE_SECRET_KEY) return;
  const since = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const pending = await Funding.find({
    user: userId,
    paymentStatus: 'pending',
    isDemo: false,
    stripeSessionId: { $type: 'string' },
    createdAt: { $gte: since },
  })
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

  for (const p of pending) {
    try {
      const session = await getStripe().checkout.sessions.retrieve(p.stripeSessionId as string);
      await settleSession(session);
    } catch {
      /* ignore and retry next time */
    }
  }
}
