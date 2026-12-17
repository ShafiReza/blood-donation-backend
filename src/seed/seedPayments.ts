import { Funding } from '../models/Funding.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import type { PaymentStatus } from '../types/index.js';

const SAMPLE: { amount: number; status: PaymentStatus; daysAgo: number }[] = [
  { amount: 500, status: 'success', daysAgo: 3 },
  { amount: 1000, status: 'success', daysAgo: 9 },
  { amount: 250, status: 'success', daysAgo: 16 },
  { amount: 2000, status: 'success', daysAgo: 28 },
  { amount: 750, status: 'success', daysAgo: 45 },
  { amount: 300, status: 'pending', daysAgo: 1 },
  { amount: 1500, status: 'failed', daysAgo: 12 },
  { amount: 400, status: 'canceled', daysAgo: 20 },
];

/**
 * Demo funding rows are flagged isDemo=true: the UI labels them "Demo" and every real funding
 * total (stats, dashboard, charts) filters them out, so they can never inflate verified totals.
 */
export async function seedPayments(): Promise<{ created: number; skipped: boolean }> {
  if (await Funding.exists({ isDemo: true })) return { created: 0, skipped: true };
  const donors = await User.find({ role: 'donor', status: 'active' }).sort({ email: 1 }).limit(8).lean();
  if (!donors.length) throw new Error('Seed users first.');

  const docs = SAMPLE.map((s, i) => {
    const u = donors[i % donors.length];
    const when = new Date(Date.now() - s.daysAgo * 24 * 60 * 60 * 1000);
    return {
      user: u._id,
      userName: u.name,
      userEmail: u.email,
      amount: s.amount,
      currency: env.STRIPE_CURRENCY.toUpperCase(),
      transactionId: `DEMO-${String(i + 1).padStart(4, '0')}`,
      paymentGateway: 'stripe',
      paymentStatus: s.status,
      validationData: { demo: true, note: 'Seeded demo record - not a real payment' },
      paidAt: s.status === 'success' ? when : null,
      isDemo: true,
      createdAt: when,
      updatedAt: when,
    };
  });
  await Funding.insertMany(docs);
  return { created: docs.length, skipped: false };
}
