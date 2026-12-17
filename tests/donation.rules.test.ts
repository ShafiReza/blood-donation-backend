import { describe, expect, it } from 'vitest';
import { canChangeStatus, canEditRequest } from '../src/modules/donations/donation.rules.js';

const base = { isOwner: false, isAssignedDonor: false };

describe('canChangeStatus', () => {
  it('lets admins set any status', () => {
    expect(canChangeStatus({ ...base, role: 'admin', from: 'pending', to: 'inprogress' }).ok).toBe(true);
    expect(canChangeStatus({ ...base, role: 'admin', from: 'done', to: 'pending' }).ok).toBe(true);
  });
  it('rejects no-op transitions', () => {
    expect(canChangeStatus({ ...base, role: 'admin', from: 'done', to: 'done' }).ok).toBe(false);
  });
  it('lets volunteers finish or cancel in-progress requests only', () => {
    expect(canChangeStatus({ ...base, role: 'volunteer', from: 'inprogress', to: 'done' }).ok).toBe(true);
    expect(canChangeStatus({ ...base, role: 'volunteer', from: 'inprogress', to: 'canceled' }).ok).toBe(true);
    expect(canChangeStatus({ ...base, role: 'volunteer', from: 'pending', to: 'inprogress' }).ok).toBe(false);
    expect(canChangeStatus({ ...base, role: 'volunteer', from: 'done', to: 'pending' }).ok).toBe(false);
  });
  it('blocks donors who neither own nor were assigned the request', () => {
    expect(canChangeStatus({ ...base, role: 'donor', from: 'inprogress', to: 'done' }).ok).toBe(false);
  });
  it('lets the owner and the assigned donor finish in-progress requests', () => {
    expect(canChangeStatus({ role: 'donor', isOwner: true, isAssignedDonor: false, from: 'inprogress', to: 'done' }).ok).toBe(true);
    expect(canChangeStatus({ role: 'donor', isOwner: false, isAssignedDonor: true, from: 'inprogress', to: 'canceled' }).ok).toBe(true);
  });
  it('does not let donors mark a pending request as done', () => {
    expect(canChangeStatus({ role: 'donor', isOwner: true, isAssignedDonor: false, from: 'pending', to: 'done' }).ok).toBe(false);
  });
});

describe('canEditRequest', () => {
  it('allows admins always, owners only while pending, and nobody else', () => {
    expect(canEditRequest('admin', false, 'done').ok).toBe(true);
    expect(canEditRequest('donor', true, 'pending').ok).toBe(true);
    expect(canEditRequest('donor', true, 'inprogress').ok).toBe(false);
    expect(canEditRequest('donor', false, 'pending').ok).toBe(false);
    expect(canEditRequest('volunteer', false, 'pending').ok).toBe(false);
  });
});
