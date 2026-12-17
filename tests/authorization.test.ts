import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { requireActive, requireRole } from '../src/middlewares/auth.js';
import { stripOperators } from '../src/middlewares/sanitize.js';
import { detectImageType } from '../src/modules/uploads/uploads.routes.js';

vi.mock('../src/config/env.js', () => ({
  env: { JWT_SECRET: 'x'.repeat(32), isProd: false, features: {}, IMGBB_API_KEY: undefined },
}));

const run = (mw: ReturnType<typeof requireRole>, user?: { role: string; status?: string }) => {
  const next = vi.fn();
  mw({ user } as unknown as Request, {} as Response, next);
  return next.mock.calls[0]?.[0] as { statusCode?: number } | undefined;
};

describe('requireRole', () => {
  it('rejects anonymous requests with 401', () => {
    expect(run(requireRole('admin'))?.statusCode).toBe(401);
  });
  it('rejects the wrong role with 403', () => {
    expect(run(requireRole('admin'), { role: 'donor' })?.statusCode).toBe(403);
    expect(run(requireRole('admin'), { role: 'volunteer' })?.statusCode).toBe(403);
  });
  it('allows a permitted role', () => {
    expect(run(requireRole('admin', 'volunteer'), { role: 'volunteer' })).toBeUndefined();
  });
});

describe('requireActive', () => {
  it('blocks blocked users with 403', () => {
    expect(run(requireActive, { role: 'donor', status: 'blocked' })?.statusCode).toBe(403);
  });
  it('allows active users', () => {
    expect(run(requireActive, { role: 'donor', status: 'active' })).toBeUndefined();
  });
});

describe('stripOperators (NoSQL injection guard)', () => {
  it('removes $-operators and dotted keys recursively', () => {
    const input = { email: { $gt: '' }, nested: { 'a.b': 1, ok: 2 }, list: [{ $where: 'x', fine: 1 }] };
    expect(stripOperators(input)).toEqual({ email: {}, nested: { ok: 2 }, list: [{ fine: 1 }] });
  });
});

describe('detectImageType', () => {
  it('recognises PNG/JPEG signatures and rejects other content', () => {
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)]);
    const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(12)]);
    expect(detectImageType(png)).toBe('image/png');
    expect(detectImageType(jpg)).toBe('image/jpeg');
    expect(detectImageType(Buffer.from('<?php echo 1; ?> padding padding'))).toBeNull();
  });
});
