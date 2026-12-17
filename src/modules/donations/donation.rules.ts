import type { DonationStatus, Role } from '../../types/index.js';

export interface TransitionInput {
  role: Role;
  isOwner: boolean;
  isAssignedDonor: boolean;
  from: DonationStatus;
  to: DonationStatus;
}

/**
 * Pure authorization rules for donation status changes (unit-tested).
 *  - admin: may set any status.
 *  - volunteer: may only cancel pending requests, or finish/cancel in-progress ones.
 *  - donor: only the requester or the assigned donor, and only inprogress -> done|canceled
 *           (the requester may also cancel their own pending request).
 *  - pending -> inprogress is performed through the "respond" endpoint (or by an admin).
 */
export function canChangeStatus(i: TransitionInput): { ok: boolean; reason?: string } {
  if (i.from === i.to) return { ok: false, reason: `Request is already ${i.to}` };
  if (i.role === 'admin') return { ok: true };

  const finishing = i.from === 'inprogress' && (i.to === 'done' || i.to === 'canceled');
  const cancelingPending = i.from === 'pending' && i.to === 'canceled';

  if (i.role === 'volunteer') {
    return finishing || cancelingPending
      ? { ok: true }
      : { ok: false, reason: 'Volunteers can only mark in-progress requests as done or canceled' };
  }

  if (!i.isOwner && !i.isAssignedDonor) return { ok: false, reason: 'You can only update your own requests' };
  if (finishing) return { ok: true };
  if (cancelingPending && i.isOwner) return { ok: true };
  return { ok: false, reason: 'Only in-progress requests can be marked as done or canceled' };
}

export function canEditRequest(role: Role, isOwner: boolean, status: DonationStatus): { ok: boolean; reason?: string } {
  if (role === 'admin') return { ok: true };
  if (!isOwner) return { ok: false, reason: 'You can only edit your own requests' };
  if (status !== 'pending') return { ok: false, reason: 'Only pending requests can be edited' };
  return { ok: true };
}
