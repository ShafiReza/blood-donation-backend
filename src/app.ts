import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { toNodeHandler } from 'better-auth/node';
import { env } from './config/env.js';
import { getAuth } from './config/auth.js';
import { authLimiter, globalLimiter } from './middlewares/rateLimit.js';
import { sanitizeInput } from './middlewares/sanitize.js';
import { errorHandler, notFound } from './middlewares/error.js';
import { stripeWebhook } from './modules/payments/payments.webhook.js';
import routes from './routes/index.js';

export function createApp() {
  const app = express();
  if (env.isProd) app.set('trust proxy', 1);

  //app.use(helmet());
  app.use((helmet as unknown as () => express.RequestHandler)());
  const corsMiddleware = cors({
    origin: (origin, cb) => {
      // Non-browser clients (no Origin header) and whitelisted frontends are allowed.
      cb(null, !origin || env.frontendOrigins.includes(origin.replace(/\/$/, '')));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['set-auth-token'],
  });
  // The Stripe webhook is a server-to-server POST authenticated by its signature, not by origin.
  const gatewayCallback = /^\/api\/payments\/webhook\/?$/;
  app.use((req, res, next) => (gatewayCallback.test(req.path) ? next() : corsMiddleware(req, res, next)));
  app.use(globalLimiter);

  // Better Auth must be mounted BEFORE express.json().
  app.use('/api/auth/sign-in', authLimiter);
  app.use('/api/auth/sign-up', authLimiter);
  app.all('/api/auth/*splat', (req, res) => toNodeHandler(getAuth())(req, res));

  // Stripe signature verification needs the RAW body, so this must come before express.json().
  app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), stripeWebhook);

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(sanitizeInput);

  app.use('/api', routes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
