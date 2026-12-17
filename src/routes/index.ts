import { Router } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import authRouter from '../modules/auth/auth.routes.js';
import { donorsRouter, usersRouter } from '../modules/users/users.routes.js';
import donationsRouter from '../modules/donations/donations.routes.js';
import paymentsRouter from '../modules/payments/payments.routes.js';
import fundingRouter from '../modules/funding/funding.routes.js';
import chatbotRouter from '../modules/chatbot/chatbot.routes.js';
import contactRouter from '../modules/contact/contact.routes.js';
import uploadsRouter from '../modules/uploads/uploads.routes.js';
import statsRouter from '../modules/stats/stats.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    integrations: env.features,
  });
});

router.use('/session', authRouter);
router.use('/users', usersRouter);
router.use('/donors', donorsRouter);
router.use('/donations', donationsRouter);
router.use('/payments', paymentsRouter);
router.use('/funding', fundingRouter);
router.use('/chatbot', chatbotRouter);
router.use('/contact', contactRouter);
router.use('/uploads', uploadsRouter);
router.use('/stats', statsRouter);

export default router;
