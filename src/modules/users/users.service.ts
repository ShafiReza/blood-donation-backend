import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertObjectId } from '../../utils/objectId.js';
import { buildMeta } from '../../utils/pagination.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import type { Role, UserStatus } from '../../types/index.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toUserDTO(u: any) {
  return {
    id: String(u._id),
    name: u.name as string,
    email: u.email as string,
    image: (u.image ?? null) as string | null,
    bloodGroup: u.bloodGroup as string,
    district: u.district as string,
    upazila: u.upazila as string,
    role: (u.role ?? 'donor') as Role,
    status: (u.status ?? 'active') as UserStatus,
    createdAt: u.createdAt as Date,
  };
}

export async function getMe(id: string) {
  const user = await User.findById(id).lean();
  if (!user) throw new ApiError(404, 'User not found');
  return toUserDTO(user);
}

interface ProfileInput {
  name: string;
  bloodGroup: string;
  district: string;
  upazila: string;
  image?: string | null;
}

export async function updateMe(id: string, input: ProfileInput) {
  // Only whitelisted profile fields are written: email, role and status can never be changed here.
  const $set: Record<string, unknown> = {
    name: input.name,
    bloodGroup: input.bloodGroup,
    district: input.district,
    upazila: input.upazila,
  };
  if (input.image !== undefined) $set.image = input.image;
  const user = await User.findByIdAndUpdate(id, { $set }, { new: true, runValidators: true }).lean();
  if (!user) throw new ApiError(404, 'User not found');
  return toUserDTO(user);
}

export async function listUsers(q: { page: number; limit: number; status?: UserStatus; q?: string }) {
  const filter: Record<string, unknown> = {};
  if (q.status) filter.status = q.status;
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    User.countDocuments(filter),
  ]);
  return { items: items.map(toUserDTO), meta: buildMeta(q.page, q.limit, total) };
}

export async function setUserStatus(actorId: string, targetId: string, status: UserStatus) {
  assertObjectId(targetId, 'user id');
  if (actorId === targetId) throw new ApiError(400, 'You cannot change your own status');
  const user = await User.findByIdAndUpdate(targetId, { $set: { status } }, { new: true }).lean();
  if (!user) throw new ApiError(404, 'User not found');
  return toUserDTO(user);
}

export async function setUserRole(actorId: string, targetId: string, role: Role) {
  assertObjectId(targetId, 'user id');
  if (actorId === targetId) throw new ApiError(400, 'You cannot change your own role');
  const user = await User.findByIdAndUpdate(targetId, { $set: { role } }, { new: true }).lean();
  if (!user) throw new ApiError(404, 'User not found');
  return toUserDTO(user);
}

export async function searchDonors(q: { page: number; limit: number; bloodGroup?: string; district?: string; upazila?: string }) {
  const filter: Record<string, unknown> = { status: 'active' };
  if (q.bloodGroup) filter.bloodGroup = q.bloodGroup;
  if (q.district) filter.district = q.district;
  if (q.upazila) filter.upazila = q.upazila;
  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ name: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    User.countDocuments(filter),
  ]);
  const donors = items.map((u) => ({
    id: String(u._id),
    name: u.name,
    email: u.email,
    image: u.image ?? null,
    bloodGroup: u.bloodGroup,
    district: u.district,
    upazila: u.upazila,
  }));
  return { items: donors, meta: buildMeta(q.page, q.limit, total) };
}
