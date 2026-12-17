const ZERO_DECIMAL = new Set(['bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga', 'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf']);

/** Stripe amounts are integers in the currency's smallest unit (cents for USD). */
export function toMinorUnits(amount: number, currency: string): number {
  return ZERO_DECIMAL.has(currency.toLowerCase()) ? Math.round(amount) : Math.round(amount * 100);
}

export interface ExpectedPayment {
  transactionId: string;
  sessionId: string;
  amount: number;
  currency: string;
}

export interface StripeSessionLike {
  id: string;
  payment_status?: string | null;
  amount_total?: number | null;
  currency?: string | null;
  client_reference_id?: string | null;
  metadata?: Record<string, string> | null;
}

export interface VerifyResult {
  ok: boolean;
  reason?: string;
}

/**
 * Pure verification of a Stripe Checkout Session against what we stored BEFORE redirecting the
 * user. A payment only becomes successful when every check passes.
 */
export function evaluateSession(expected: ExpectedPayment, s: StripeSessionLike | null | undefined): VerifyResult {
  if (!s) return { ok: false, reason: 'Missing Stripe session' };
  if (!expected.sessionId || s.id !== expected.sessionId) return { ok: false, reason: 'Session ID mismatch' };
  const ref = s.client_reference_id ?? s.metadata?.transactionId;
  if (ref !== expected.transactionId) return { ok: false, reason: 'Transaction ID mismatch' };
  if (s.payment_status !== 'paid') return { ok: false, reason: `Payment status is ${String(s.payment_status)}` };
  if ((s.currency ?? '').toLowerCase() !== expected.currency.toLowerCase()) return { ok: false, reason: 'Currency mismatch' };
  if (s.amount_total !== toMinorUnits(expected.amount, expected.currency)) return { ok: false, reason: 'Amount mismatch' };
  return { ok: true };
}
