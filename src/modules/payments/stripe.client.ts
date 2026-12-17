import Stripe from 'stripe';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new ApiError(503, 'Payments are not configured. Set STRIPE_SECRET_KEY on the server.');
  }
  client ??= new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}

/** Converts Stripe SDK errors into safe, user-facing ApiErrors. */
export function mapStripeError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  const e = err as { type?: string; message?: string };
  if (e.type === 'StripeAuthenticationError') return new ApiError(503, 'Payments are misconfigured (invalid Stripe key). Please contact the administrator.');
  if (e.type === 'StripeConnectionError') return new ApiError(502, 'Could not reach Stripe. Please try again.');
  if (e.type === 'StripeRateLimitError') return new ApiError(429, 'Too many payment requests. Please try again shortly.');
  if (e.type === 'StripeInvalidRequestError') return new ApiError(502, `Stripe rejected the request: ${e.message ?? 'invalid request'}`);
  return new ApiError(502, 'The payment provider returned an error. Please try again.');
}
