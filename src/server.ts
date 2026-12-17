import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDB, ensureIndexes } from './config/db.js';
import { initAuth } from './config/auth.js';
import { createApp } from './app.js';

async function main() {
  await connectDB();
  await ensureIndexes();
  initAuth();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`🚀 LifeFlow API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(
      `   Integrations → Gemini: ${env.features.gemini ? 'on' : 'off'} | ImageBB: ${env.features.imgbb ? 'on' : 'off'} | Stripe: ${env.features.stripe ? (env.STRIPE_SECRET_KEY?.startsWith('sk_live_') ? 'LIVE' : 'test') : 'off'}`,
    );
  });

  const shutdown = (signal: string) => {
    console.log(`\n${signal} received, shutting down...`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
