import { Router } from 'express';
import { z } from 'zod';
import { ContactMessage } from '../../models/ContactMessage.js';
import { authenticate, requireRole } from '../../middlewares/auth.js';
import { contactLimiter } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import { buildMeta, paginationQuery } from '../../utils/pagination.js';
import { sendSuccess } from '../../utils/response.js';

const router = Router();

const contactSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    subject: z.string().trim().min(3).max(120),
    message: z.string().trim().min(10).max(2000),
  })
  .strict();

router.post('/', contactLimiter, validate({ body: contactSchema }), async (req, res) => {
  await ContactMessage.create(req.body);
  sendSuccess(res, null, 'Thanks for reaching out. We will get back to you soon.', 201);
});

router.get('/', authenticate, requireRole('admin'), validate({ query: z.object(paginationQuery) }), async (_req, res) => {
  const { page, limit } = res.locals.query;
  const [items, total] = await Promise.all([
    ContactMessage.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ContactMessage.countDocuments(),
  ]);
  sendSuccess(res, items, 'Messages fetched', 200, buildMeta(page, limit, total));
});

export default router;
