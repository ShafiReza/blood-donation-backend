import readline from 'node:readline/promises';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { initAuth } from '../config/auth.js';
import { resetDatabase, seedDatabase } from './seedDatabase.js';

const isLocalUri = (uri: string) => /(\/\/|@)(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(uri);

async function main() {
  const reset = process.argv.includes('--reset');

  if (env.isProd && !env.ALLOW_DEMO_SEED) {
    console.error('❌ Refusing to seed: NODE_ENV=production. Demo accounts are development-only.');
    console.error('   (Set ALLOW_DEMO_SEED=true only for an explicit demo deployment.)');
    process.exit(1);
  }

  if (reset) {
    if (env.isProd) {
      console.error('❌ seed:reset never runs in production.');
      process.exit(1);
    }
    if (!isLocalUri(env.MONGODB_URI) && !env.ALLOW_REMOTE_RESET) {
      console.error('❌ seed:reset refuses to touch a non-local database. Set ALLOW_REMOTE_RESET=true if you really mean it.');
      process.exit(1);
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(`⚠️  This will DELETE all LifeFlow data in "${env.MONGODB_URI.replace(/\/\/.*@/, '//***@')}".\n   Type RESET to continue: `);
    rl.close();
    if (answer.trim() !== 'RESET') {
      console.log('Cancelled. Nothing was deleted.');
      process.exit(0);
    }
  }

  await connectDB();
  initAuth();
  if (reset) await resetDatabase();
  await seedDatabase();
  await disconnectDB();
}

main().catch(async (err) => {
  console.error('❌ Seeding failed:', err instanceof Error ? err.message : err);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
