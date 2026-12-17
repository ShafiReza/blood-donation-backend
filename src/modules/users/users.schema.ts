import { z } from 'zod';
import { BLOOD_GROUPS, ROLES, USER_STATUSES } from '../../types/index.js';
import { paginationQuery } from '../../utils/pagination.js';
import { isValidLocation } from '../../utils/locations.js';

const location = (d: string, u: string) => isValidLocation(d, u);

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    bloodGroup: z.enum(BLOOD_GROUPS),
    district: z.string().trim().min(1),
    upazila: z.string().trim().min(1),
    image: z.string().url().max(500).nullable().optional(),
  })
  .strict()
  .refine((v) => location(v.district, v.upazila), { message: 'Upazila does not belong to the selected district', path: ['upazila'] });

export const listUsersQuery = z.object({
  ...paginationQuery,
  status: z.enum(USER_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
});

export const idParams = z.object({ id: z.string().min(1) });
export const statusBody = z.object({ status: z.enum(USER_STATUSES) }).strict();
export const roleBody = z.object({ role: z.enum(ROLES) }).strict();

export const searchDonorsQuery = z.object({
  ...paginationQuery,
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  district: z.string().trim().max(60).optional(),
  upazila: z.string().trim().max(60).optional(),
});
