import { DonationRequest } from '../../models/DonationRequest.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId } from '../../utils/objectId.js';
import { buildMeta } from '../../utils/pagination.js';
import type { AuthUser, DonationStatus } from '../../types/index.js';
import { canChangeStatus, canEditRequest } from './donation.rules.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toDonationDTO(d: any) {
  return {
    id: String(d._id),
    requester: String(d.requester),
    requesterName: d.requesterName as string,
    requesterEmail: d.requesterEmail as string,
    recipientName: d.recipientName as string,
    recipientDistrict: d.recipientDistrict as string,
    recipientUpazila: d.recipientUpazila as string,
    hospitalName: d.hospitalName as string,
    fullAddress: d.fullAddress as string,
    bloodGroup: d.bloodGroup as string,
    donationDate: d.donationDate as Date,
    donationTime: d.donationTime as string,
    requestMessage: d.requestMessage as string,
    donationStatus: d.donationStatus as DonationStatus,
    donor: d.donor ? String(d.donor) : null,
    donorName: (d.donorName ?? null) as string | null,
    donorEmail: (d.donorEmail ?? null) as string | null,
    createdAt: d.createdAt as Date,
    updatedAt: d.updatedAt as Date,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toPublicDTO(d: any) {
  return {
    id: String(d._id),
    recipientName: d.recipientName as string,
    recipientDistrict: d.recipientDistrict as string,
    recipientUpazila: d.recipientUpazila as string,
    bloodGroup: d.bloodGroup as string,
    donationDate: d.donationDate as Date,
    donationTime: d.donationTime as string,
    donationStatus: d.donationStatus as DonationStatus,
  };
}

interface Page {
  page: number;
  limit: number;
  status?: DonationStatus;
}

async function paged(filter: Record<string, unknown>, q: Page, sort: Record<string, 1 | -1> = { createdAt: -1 }) {
  const [items, total] = await Promise.all([
    DonationRequest.find(filter)
      .sort(sort)
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    DonationRequest.countDocuments(filter),
  ]);
  return { items, meta: buildMeta(q.page, q.limit, total) };
}

export async function createRequest(user: AuthUser, input: Record<string, unknown>) {
  // Requester identity always comes from the verified account, never from the request body.
  const doc = await DonationRequest.create({
    ...input,
    requester: user.id,
    requesterName: user.name,
    requesterEmail: user.email,
    donationStatus: 'pending',
  });
  return toDonationDTO(doc.toObject());
}

export async function listPublic(q: Page) {
  const { items, meta } = await paged({ donationStatus: 'pending' }, q, { donationDate: 1, createdAt: -1 });
  return { items: items.map(toPublicDTO), meta };
}

export async function listMine(userId: string, q: Page) {
  const filter: Record<string, unknown> = { requester: userId };
  if (q.status) filter.donationStatus = q.status;
  const { items, meta } = await paged(filter, q);
  return { items: items.map(toDonationDTO), meta };
}

export async function listAll(q: Page) {
  const filter: Record<string, unknown> = {};
  if (q.status) filter.donationStatus = q.status;
  const { items, meta } = await paged(filter, q);
  return { items: items.map(toDonationDTO), meta };
}

export async function getById(id: string) {
  assertObjectId(id, 'request id');
  const doc = await DonationRequest.findById(id).lean();
  if (!doc) throw new ApiError(404, 'Donation request not found');
  return toDonationDTO(doc);
}

export async function updateRequest(user: AuthUser, id: string, input: Record<string, unknown>) {
  assertObjectId(id, 'request id');
  const doc = await DonationRequest.findById(id);
  if (!doc) throw new ApiError(404, 'Donation request not found');
  if (user.role !== 'admin' && user.status === 'blocked') throw new ApiError(403, 'Your account is blocked.');
  const check = canEditRequest(user.role, String(doc.requester) === user.id, doc.donationStatus);
  if (!check.ok) throw new ApiError(403, check.reason!);
  doc.set(input);
  await doc.save();
  return toDonationDTO(doc.toObject());
}

export async function deleteRequest(user: AuthUser, id: string) {
  assertObjectId(id, 'request id');
  const doc = await DonationRequest.findById(id);
  if (!doc) throw new ApiError(404, 'Donation request not found');
  const isOwner = String(doc.requester) === user.id;
  if (user.role !== 'admin' && !isOwner) throw new ApiError(403, 'You can only delete your own requests');
  if (user.role !== 'admin' && user.status === 'blocked') throw new ApiError(403, 'Your account is blocked.');
  await doc.deleteOne();
}

export async function changeStatus(user: AuthUser, id: string, to: DonationStatus) {
  assertObjectId(id, 'request id');
  const doc = await DonationRequest.findById(id);
  if (!doc) throw new ApiError(404, 'Donation request not found');

  const check = canChangeStatus({
    role: user.role,
    isOwner: String(doc.requester) === user.id,
    isAssignedDonor: doc.donor ? String(doc.donor) === user.id : false,
    from: doc.donationStatus,
    to,
  });
  if (!check.ok) throw new ApiError(403, check.reason!);
  if (user.role === 'donor' && user.status === 'blocked') throw new ApiError(403, 'Your account is blocked.');

  doc.donationStatus = to;
  await doc.save();
  return toDonationDTO(doc.toObject());
}

/** A donor offers to donate: pending -> inprogress, atomically, so only one donor can claim a request. */
export async function respond(user: AuthUser, id: string) {
  assertObjectId(id, 'request id');
  const existing = await DonationRequest.findById(id).lean();
  if (!existing) throw new ApiError(404, 'Donation request not found');
  if (String(existing.requester) === user.id) throw new ApiError(400, 'You cannot respond to your own request');

  const doc = await DonationRequest.findOneAndUpdate(
    { _id: id, donationStatus: 'pending' },
    { $set: { donationStatus: 'inprogress', donor: user.id, donorName: user.name, donorEmail: user.email } },
    { new: true },
  ).lean();
  if (!doc) throw new ApiError(409, 'This request is no longer pending');
  return toDonationDTO(doc);
}
