import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { bearer } from 'better-auth/plugins';
import mongoose from 'mongoose';
import { env } from './env.js';

function build() {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Mongoose must be connected before Better Auth is initialised.');

  return betterAuth({
    appName: 'LifeFlow',
    // Lets the session token travel in an Authorization header, for browsers that block cross-site cookies.
    plugins: [bearer()],
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: mongodbAdapter(db as never),
    trustedOrigins: env.frontendOrigins,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      requireEmailVerification: false,
      autoSignIn: true,
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    user: {
      additionalFields: {
        // input:false => can never be supplied by a client (prevents role escalation).
        role: { type: 'string', required: false, defaultValue: 'donor', input: false },
        status: { type: 'string', required: false, defaultValue: 'active', input: false },
        bloodGroup: { type: 'string', required: true },
        district: { type: 'string', required: true },
        upazila: { type: 'string', required: true },
      },
    },
    advanced: {
      useSecureCookies: env.isProd,
      // Frontend and API live on different sites in production, so cookies must be SameSite=None; Secure.
      defaultCookieAttributes: env.isProd
        ? { sameSite: 'none', secure: true, httpOnly: true }
        : { sameSite: 'lax', httpOnly: true },
    },
  });
}

export type AuthInstance = ReturnType<typeof build>;
let instance: AuthInstance | null = null;

export function initAuth(): AuthInstance {
  instance ??= build();
  return instance;
}

export function getAuth(): AuthInstance {
  if (!instance) throw new Error('Better Auth has not been initialised.');
  return instance;
}
