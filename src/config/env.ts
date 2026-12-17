import 'dotenv/config';
import { z } from 'zod';

const bool = z.enum(['true', 'false']).default('false');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  FRONTEND_URL: z.string().min(1).default('http://localhost:3000'),
  BACKEND_URL: z.string().url().default('http://localhost:5000'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/lifeflow'),
  BETTER_AUTH_SECRET: z
    .string({ required_error: 'is required (run: npm run gen:secret)' })
    .min(16, 'must be at least 16 characters (run: npm run gen:secret)'),
  BETTER_AUTH_URL: z.string().url().default('http://localhost:5000'),
  JWT_SECRET: z
    .string({ required_error: 'is required (run: npm run gen:secret)' })
    .min(16, 'must be at least 16 characters (run: npm run gen:secret)'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  IMGBB_API_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(), // not used by hosted Checkout; accepted so it can live in .env
  STRIPE_WEBHOOK_SECRET: z.string().optional(), // optional: payments verify without it
  STRIPE_CURRENCY: z.string().regex(/^[a-zA-Z]{3}$/, 'must be a 3-letter ISO currency code').default('usd'),
  ALLOW_DEMO_SEED: bool,
  ALLOW_REMOTE_RESET: bool,
});

// Treat empty strings (e.g. `GEMINI_API_KEY=`) as "not set".
const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ''));
const parsed = schema.safeParse(raw);

if (!parsed.success) {
  console.error('\n❌ Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`   • ${issue.path.join('.') || 'env'}: ${issue.message}`);
  }
  console.error('\nCopy .env.example to .env and fill in the required values.\n');
  process.exit(1);
}

const e = parsed.data;
const isProd = e.NODE_ENV === 'production';
const placeholder = /^(generate-|change-?me)/i;

if (isProd) {
  const problems: string[] = [];
  if (placeholder.test(e.BETTER_AUTH_SECRET)) problems.push('BETTER_AUTH_SECRET still contains the placeholder value');
  if (placeholder.test(e.JWT_SECRET)) problems.push('JWT_SECRET still contains the placeholder value');
  if (e.BETTER_AUTH_SECRET === e.JWT_SECRET) problems.push('BETTER_AUTH_SECRET and JWT_SECRET must be different');
  if (e.STRIPE_SECRET_KEY?.startsWith('sk_test_')) console.warn('⚠️  Production is using a Stripe TEST key (payments will not be real).');
  if (problems.length) {
    console.error('\n❌ Unsafe production configuration:');
    problems.forEach((p) => console.error(`   • ${p}`));
    process.exit(1);
  }
} else if (placeholder.test(e.BETTER_AUTH_SECRET) || placeholder.test(e.JWT_SECRET)) {
  console.warn('⚠️  Placeholder secrets detected. Fine for local development; run `npm run gen:secret` before deploying.');
}

const frontendOrigins = e.FRONTEND_URL.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

export const env = {
  ...e,
  isProd,
  frontendOrigins,
  frontendUrl: frontendOrigins[0],
  STRIPE_CURRENCY: e.STRIPE_CURRENCY.toLowerCase(),
  ALLOW_DEMO_SEED: e.ALLOW_DEMO_SEED === 'true',
  ALLOW_REMOTE_RESET: e.ALLOW_REMOTE_RESET === 'true',
  features: {
    gemini: Boolean(e.GEMINI_API_KEY),
    imgbb: Boolean(e.IMGBB_API_KEY),
    stripe: Boolean(e.STRIPE_SECRET_KEY),
  },
};

export type Env = typeof env;
