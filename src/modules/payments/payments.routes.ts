import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireActive } from '../../middlewares/auth.js';
import { paymentLimiter } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import { sendSuccess } from '../../utils/response.js';
import * as service from './payments.service.js';

const router = Router();

const initiateSchema = z.object({ amount: z.coerce.number().min(service.MIN_AMOUNT).max(service.MAX_AMOUNT) }).strict();
const tranSchema = z.object({ transactionId: z.string().trim().min(5).max(60) }).strict();

router.post('/initiate', paymentLimiter, authenticate, requireActive, validate({ body: initiateSchema }), async (req, res) => {
  const amount = Math.round(req.body.amount * 100) / 100;
  sendSuccess(res, await service.initiatePayment(req.user!, amount), 'Checkout session created', 201);
});

router.post('/confirm', paymentLimiter, authenticate, validate({ body: tranSchema }), async (req, res) => {
  sendSuccess(res, await service.confirmPayment(req.user!, req.body.transactionId));
});

router.post('/cancel', authenticate, validate({ body: tranSchema }), async (req, res) => {
  sendSuccess(res, await service.cancelPayment(req.user!, req.body.transactionId));
});

router.get('/status/:tranId', authenticate, async (req, res) => {
  sendSuccess(res, await service.getStatus(req.user!, String(req.params.tranId)));
});

export default router;
