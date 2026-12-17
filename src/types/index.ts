export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export const ROLES = ['admin', 'volunteer', 'donor'] as const;
export const USER_STATUSES = ['active', 'blocked'] as const;
export const DONATION_STATUSES = ['pending', 'inprogress', 'done', 'canceled'] as const;
export const PAYMENT_STATUSES = ['pending', 'success', 'failed', 'canceled'] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export type Role = (typeof ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
export type DonationStatus = (typeof DONATION_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
  status: UserStatus;
  bloodGroup: BloodGroup;
  district: string;
  upazila: string;
}
