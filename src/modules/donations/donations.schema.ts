import { z } from 'zod';
import { BLOOD_GROUPS, DONATION_STATUSES } from '../../types/index.js';
import { paginationQuery } from '../../utils/pagination.js';
import { isValidLocation } from '../../utils/locations.js';

const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const base = z.object({
  recipientName: z.string().trim().min(2).max(100),
  recipientDistrict: z.string().trim().min(1),
  recipientUpazila: z.string().trim().min(1),
  hospitalName: z.string().trim().min(2).max(150),
  fullAddress: z.string().trim().min(5).max(300),
  bloodGroup: z.enum(BLOOD_GROUPS),
  donationDate: z.coerce.date(),
  donationTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24-hour) format'),
  requestMessage: z.string().trim().min(10).max(1000),
});

const locationCheck = (v: { recipientDistrict: string; recipientUpazila: string }) =>
  isValidLocation(v.recipientDistrict, v.recipientUpazila);

export const createDonationSchema = base
  .strict()
  .refine(locationCheck, { message: 'Upazila does not belong to the selected district', path: ['recipientUpazila'] })
  .refine((v) => v.donationDate >= today(), { message: 'Donation date cannot be in the past', path: ['donationDate'] });

export const updateDonationSchema = base
  .strict()
  .refine(locationCheck, { message: 'Upazila does not belong to the selected district', path: ['recipientUpazila'] });

export const idParams = z.object({ id: z.string().min(1) });
export const statusBody = z.object({ status: z.enum(DONATION_STATUSES) }).strict();
export const listQuery = z.object({ ...paginationQuery, status: z.enum(DONATION_STATUSES).optional() });
export const publicQuery = z.object({ ...paginationQuery });
