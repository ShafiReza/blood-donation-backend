import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/auth.js';
import { chatbotLimiter } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import * as service from './chatbot.service.js';

const router = Router();

const messageSchema = z
  .object({
    messages: z
      .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(2000) }))
      .min(1)
      .max(20),
  })
  .strict();

router.get('/health', async (_req, res) => {
  sendSuccess(res, await service.health(), 'Chatbot health');
});

router.post('/message', chatbotLimiter, authenticate, validate({ body: messageSchema }), async (req, res) => {
  const messages = req.body.messages as service.ChatTurn[];
  if (messages[messages.length - 1].role !== 'user') throw new ApiError(400, 'The last message must be from the user');
  if (messages[0].role !== 'user') throw new ApiError(400, 'The conversation must start with a user message');
  const reply = await service.chat(messages);
  sendSuccess(res, { reply });
});

export default router;
