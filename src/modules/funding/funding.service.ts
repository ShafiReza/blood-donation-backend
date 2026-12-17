import { Funding } from '../../models/Funding.js';
import { buildMeta } from '../../utils/pagination.js';
import type { AuthUser } from '../../types/index.js';

export async function listFunding(user: AuthUser, page: number, limit: number) {
  // Staff see every payment attempt; donors see all successful contributions plus their own attempts.
  const filter =
    user.role === 'donor'
      ? { $or: [{ paymentStatus: 'success' }, { user: user.id }] }
      : {};
  const [items, total] = await Promise.all([
    Funding.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Funding.countDocuments(filter),
  ]);
  return {
    items: items.map((f) => ({
      id: String(f._id),
      userName: f.userName,
      amount: f.amount,
      currency: f.currency,
      transactionId: f.transactionId,
      paymentStatus: f.paymentStatus,
      isDemo: f.isDemo,
      date: f.paidAt ?? f.createdAt,
      createdAt: f.createdAt,
    })),
    meta: buildMeta(page, limit, total),
  };
}

/** Real funding total: verified (success) payments only, demo records excluded. */
export async function totalFunding(): Promise<{ totalAmount: number; count: number }> {
  const [row] = await Funding.aggregate([
    { $match: { paymentStatus: 'success', isDemo: false } },
    { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  return { totalAmount: row?.totalAmount ?? 0, count: row?.count ?? 0 };
}
