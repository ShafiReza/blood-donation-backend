import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { paginationQuery } from '../../utils/pagination.js';
import { sendSuccess } from '../../utils/response.js';
import { env } from '../../config/env.js';
import { reconcilePending } from '../payments/payments.service.js';
import { listFunding, totalFunding } from './funding.service.js';

const router = Router();

router.get('/', authenticate, validate({ query: z.object(paginationQuery) }), async (req, res) => {
  const { page, limit } = res.locals.query;
  await reconcilePending(req.user!.id);
  const { items, meta } = await listFunding(req.user!, page, limit);
  sendSuccess(res, items, 'Funding fetched', 200, meta);
});

router.get('/stats', authenticate, async (_req, res) => {
  sendSuccess(res, { ...(await totalFunding()), currency: env.STRIPE_CURRENCY.toUpperCase() });
});

export default router;
