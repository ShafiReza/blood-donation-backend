import { describe, expect, it } from 'vitest';
import { evaluateSession, toMinorUnits } from '../src/modules/payments/payment.verify.js';

const expected = { transactionId: 'LF-1', sessionId: 'cs_test_1', amount: 25.5, currency: 'USD' };
const good = { id: 'cs_test_1', payment_status: 'paid', amount_total: 2550, currency: 'usd', client_reference_id: 'LF-1' };

describe('toMinorUnits', () => {
  it('converts to cents and handles zero-decimal currencies', () => {
    expect(toMinorUnits(25.5, 'usd')).toBe(2550);
    expect(toMinorUnits(19.99, 'USD')).toBe(1999);
    expect(toMinorUnits(500, 'jpy')).toBe(500);
  });
});

describe('evaluateSession (Stripe)', () => {
  it('accepts a matching paid session', () => {
    expect(evaluateSession(expected, good).ok).toBe(true);
    expect(evaluateSession(expected, { ...good, client_reference_id: null, metadata: { transactionId: 'LF-1' } }).ok).toBe(true);
  });
  it('rejects unpaid or non-paid sessions', () => {
    expect(evaluateSession(expected, { ...good, payment_status: 'unpaid' }).ok).toBe(false);
    expect(evaluateSession(expected, { ...good, payment_status: 'no_payment_required' }).ok).toBe(false);
  });
  it('rejects a session id or transaction id mismatch', () => {
    expect(evaluateSession(expected, { ...good, id: 'cs_test_other' }).reason).toMatch(/Session/);
    expect(evaluateSession(expected, { ...good, client_reference_id: 'LF-2' }).reason).toMatch(/Transaction/);
    expect(evaluateSession({ ...expected, sessionId: '' }, good).ok).toBe(false);
  });
  it('rejects amount and currency tampering', () => {
    expect(evaluateSession(expected, { ...good, amount_total: 100 }).reason).toMatch(/Amount/);
    expect(evaluateSession(expected, { ...good, currency: 'eur' }).reason).toMatch(/Currency/);
  });
  it('rejects empty sessions', () => {
    expect(evaluateSession(expected, null).ok).toBe(false);
  });
});
