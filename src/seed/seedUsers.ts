import { getAuth } from '../config/auth.js';
import { User } from '../models/User.js';
import type { BloodGroup, Role, UserStatus } from '../types/index.js';

export interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: Role;
  status?: UserStatus;
  bloodGroup: BloodGroup;
  district: string;
  upazila: string;
}

export const DEMO_ACCOUNTS: SeedUser[] = [
  { name: 'Nusrat Jahan (Admin)', email: 'admin@lifeflow.com', password: 'Admin@123456', role: 'admin', bloodGroup: 'O+', district: 'Dhaka', upazila: 'Dhanmondi' },
  { name: 'Tanvir Ahmed (Volunteer)', email: 'volunteer@lifeflow.com', password: 'Volunteer@123456', role: 'volunteer', bloodGroup: 'A+', district: 'Chattogram', upazila: 'Panchlaish' },
  { name: 'Farhana Akter (Volunteer)', email: 'volunteer2@lifeflow.com', password: 'Volunteer@123456', role: 'volunteer', bloodGroup: 'B+', district: 'Sylhet', upazila: 'Sylhet Sadar' },
  { name: 'Rakib Hasan', email: 'donor@lifeflow.com', password: 'Donor@123456', role: 'donor', bloodGroup: 'B+', district: 'Dhaka', upazila: 'Mirpur' },
];

const EXTRA_DONORS: Omit<SeedUser, 'password' | 'role'>[] = [
  { name: 'Sadia Rahman', email: 'sadia.rahman@example.com', bloodGroup: 'A+', district: 'Dhaka', upazila: 'Uttara' },
  { name: 'Mahmudul Karim', email: 'mahmudul.karim@example.com', bloodGroup: 'O+', district: 'Chattogram', upazila: 'Hathazari' },
  { name: 'Ayesha Siddika', email: 'ayesha.siddika@example.com', bloodGroup: 'AB+', district: 'Rajshahi', upazila: 'Paba' },
  { name: 'Imran Hossain', email: 'imran.hossain@example.com', bloodGroup: 'O-', district: 'Khulna', upazila: 'Dumuria' },
  { name: 'Tasnim Sultana', email: 'tasnim.sultana@example.com', bloodGroup: 'B-', district: 'Sylhet', upazila: 'Beanibazar' },
  { name: 'Shafiqul Islam', email: 'shafiqul.islam@example.com', bloodGroup: 'A-', district: 'Cumilla', upazila: 'Daudkandi' },
  { name: 'Mim Chowdhury', email: 'mim.chowdhury@example.com', bloodGroup: 'AB-', district: 'Barishal', upazila: 'Barishal Sadar' },
  { name: 'Arif Mahmud', email: 'arif.mahmud@example.com', bloodGroup: 'O+', district: 'Rangpur', upazila: 'Rangpur Sadar' },
  { name: 'Nabila Karim', email: 'nabila.karim@example.com', bloodGroup: 'B+', district: 'Gazipur', upazila: 'Kaliakair' },
  { name: 'Jahid Hasan', email: 'jahid.hasan@example.com', bloodGroup: 'A+', district: 'Mymensingh', upazila: 'Trishal' },
  { name: 'Rumana Parvin', email: 'rumana.parvin@example.com', bloodGroup: 'O+', district: 'Bogura', upazila: 'Bogura Sadar' },
  { name: 'Kamrul Alam', email: 'kamrul.alam@example.com', bloodGroup: 'B+', district: 'Cox\'s Bazar', upazila: 'Ramu' },
];

const BLOCKED_DEMO: SeedUser = {
  name: 'Blocked Demo User', email: 'blocked@lifeflow.com', password: 'Blocked@123456', role: 'donor', status: 'blocked',
  bloodGroup: 'A-', district: 'Dhaka', upazila: 'Savar',
};

export function allSeedUsers(): SeedUser[] {
  return [
    ...DEMO_ACCOUNTS,
    ...EXTRA_DONORS.map((d) => ({ ...d, password: 'Donor@123456', role: 'donor' as const })),
    BLOCKED_DEMO,
  ];
}

/** Creates accounts through Better Auth (so passwords are hashed by the real auth system). Idempotent. */
export async function seedUsers(): Promise<{ created: number; skipped: number }> {
  const auth = getAuth();
  let created = 0;
  let skipped = 0;

  for (const u of allSeedUsers()) {
    const exists = await User.exists({ email: u.email });
    if (exists) {
      skipped++;
      continue;
    }
    await auth.api.signUpEmail({
      body: {
        name: u.name,
        email: u.email,
        password: u.password,
        bloodGroup: u.bloodGroup,
        district: u.district,
        upazila: u.upazila,
      } as never,
    });
    // role/status are not client-writable through Better Auth, so seed them directly.
    await User.updateOne({ email: u.email }, { $set: { role: u.role, status: u.status ?? 'active', emailVerified: true } });
    created++;
  }
  return { created, skipped };
}
