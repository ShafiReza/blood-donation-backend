import type { Request, Response } from 'express';
import type Stripe from 'stripe';
import { env } from '../../config/env.js';
import { getStripe } from './stripe.client.js';
import { failPending, settleSession } from './payments.service.js';

/** Stripe webhook. Mounted with express.raw() so the signature can be verified against the exact bytes. */
export async function stripeWebhook(req: Request, res: Response) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    res.status(503).json({ success: false, message: 'Webhook is not configured (STRIPE_WEBHOOK_SECRET)' });
    return;
  }
  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body as Buffer, String(req.headers['stripe-signature'] ?? ''), env.STRIPE_WEBHOOK_SECRET);
  } catch {
    res.status(400).json({ success: false, message: 'Invalid webhook signature' });
    return;
  }

  const session = event.data.object as Stripe.Checkout.Session;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await settleSession(session); // verifies amount/currency/ids; unpaid async sessions stay pending
      break;
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired':
      await failPending(session.client_reference_id ?? session.metadata?.transactionId ?? undefined);
      break;
    default:
      break;
  }
  res.json({ received: true });
}
