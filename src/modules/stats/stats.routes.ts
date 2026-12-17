import { Router } from 'express';
import { DonationRequest } from '../../models/DonationRequest.js';
import { Funding } from '../../models/Funding.js';
import { User } from '../../models/User.js';
import { authenticate, requireRole } from '../../middlewares/auth.js';
import { sendSuccess } from '../../utils/response.js';
import { totalFunding } from '../funding/funding.service.js';
import { env } from '../../config/env.js';
import { BLOOD_GROUPS, DONATION_STATUSES } from '../../types/index.js';

const router = Router();

const countsByStatus = async (filter: Record<string, unknown> = {}) => {
  const rows: { _id: string; count: number }[] = await DonationRequest.aggregate([
    { $match: filter },
    { $group: { _id: '$donationStatus', count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(DONATION_STATUSES.map((s) => [s, rows.find((r) => r._id === s)?.count ?? 0])) as Record<string, number>;
};

router.get('/public', async (_req, res) => {
  const [donors, totalRequests, byStatus, funding] = await Promise.all([
    User.countDocuments({ status: 'active' }),
    DonationRequest.countDocuments(),
    countsByStatus(),
    totalFunding(),
  ]);
  sendSuccess(res, {
    totalDonors: donors,
    totalRequests,
    completedDonations: byStatus.done,
    pendingRequests: byStatus.pending,
    totalFunding: funding.totalAmount,
    currency: env.STRIPE_CURRENCY.toUpperCase(),
  });
});

router.get('/me', authenticate, async (req, res) => {
  const byStatus = await countsByStatus({ requester: req.user!.id });
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  sendSuccess(res, { total, byStatus });
});

router.get('/dashboard', authenticate, requireRole('admin', 'volunteer'), async (_req, res) => {
  const since = new Date();
  since.setDate(1);
  since.setHours(0, 0, 0, 0);
  since.setMonth(since.getMonth() - 5);

  const [totalUsers, totalRequests, byStatus, funding, bloodRows, reqMonths, fundMonths] = await Promise.all([
    User.countDocuments(),
    DonationRequest.countDocuments(),
    countsByStatus(),
    totalFunding(),
    DonationRequest.aggregate([{ $group: { _id: '$bloodGroup', count: { $sum: 1 } } }]),
    DonationRequest.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Funding.aggregate([
      { $match: { paymentStatus: 'success', isDemo: false, createdAt: { $gte: since } } },
      { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, amount: { $sum: '$amount' } } },
    ]),
  ]);

  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(since);
    d.setMonth(since.getMonth() + i);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    return {
      month: d.toLocaleString('en-US', { month: 'short' }),
      requests: reqMonths.find((r) => r._id.y === y && r._id.m === m)?.count ?? 0,
      funding: fundMonths.find((r) => r._id.y === y && r._id.m === m)?.amount ?? 0,
    };
  });

  sendSuccess(res, {
    totalUsers,
    totalRequests,
    totalFunding: funding.totalAmount,
    fundingCount: funding.count,
    currency: env.STRIPE_CURRENCY.toUpperCase(),
    byStatus,
    byBloodGroup: BLOOD_GROUPS.map((g) => ({ group: g, count: bloodRows.find((r) => r._id === g)?.count ?? 0 })),
    monthly,
  });
});

export default router;
