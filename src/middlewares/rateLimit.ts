// import rateLimit from 'express-rate-limit';
import rateLimit from 'express-rate-limit';

// const make = (windowMs: number, limit: number, message: string) =>
//   rateLimit({
//     windowMs,
//     limit,
//     standardHeaders: 'draft-7',
//     legacyHeaders: false,
//     message: { success: false, message },
//   });
const make = (windowMs: number, limit: number, message: string) =>
  (rateLimit as any)({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message },
  });

export const globalLimiter = make(15 * 60 * 1000, 600, 'Too many requests. Please try again later.');
export const authLimiter = make(15 * 60 * 1000, 40, 'Too many authentication attempts. Please try again in a few minutes.');
export const chatbotLimiter = make(60 * 1000, 15, 'You are sending messages too quickly. Please wait a moment.');
export const uploadLimiter = make(60 * 60 * 1000, 20, 'Too many uploads. Please try again later.');
export const contactLimiter = make(60 * 60 * 1000, 10, 'Too many messages sent. Please try again later.');
export const paymentLimiter = make(15 * 60 * 1000, 20, 'Too many payment attempts. Please try again later.');
