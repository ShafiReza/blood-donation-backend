import mongoose from 'mongoose';
import { ensureIndexes } from '../config/db.js';
import { User } from '../models/User.js';
import { DonationRequest } from '../models/DonationRequest.js';
import { Funding } from '../models/Funding.js';
import { seedUsers } from './seedUsers.js';
import { seedDonations } from './seedDonations.js';
import { seedPayments } from './seedPayments.js';

const COLLECTIONS_TO_RESET = ['user', 'account', 'session', 'verification', 'donationrequests', 'fundings', 'contactmessages'];

export async function resetDatabase(): Promise<void> {
  const db = mongoose.connection.db!;
  const existing = new Set((await db.listCollections().toArray()).map((c) => c.name));
  for (const name of COLLECTIONS_TO_RESET) {
    if (existing.has(name)) await db.collection(name).deleteMany({});
  }
  console.log('🧹 Cleared LifeFlow collections.');
}

export async function seedDatabase(): Promise<void> {
  console.log('📇 Creating indexes...');
  await ensureIndexes();

  console.log('👤 Seeding users (through Better Auth)...');
  const users = await seedUsers();

  console.log('🩸 Seeding donation requests...');
  const donations = await seedDonations();

  console.log('💳 Seeding demo funding records...');
  const payments = await seedPayments();

  // Validation: make sure the records the app depends on really exist.
  const [admin, volunteer, donor, byStatus, demoPayments] = await Promise.all([
    User.exists({ email: 'admin@lifeflow.com', role: 'admin' }),
    User.exists({ email: 'volunteer@lifeflow.com', role: 'volunteer' }),
    User.exists({ email: 'donor@lifeflow.com', role: 'donor' }),
    DonationRequest.aggregate([{ $group: { _id: '$donationStatus', n: { $sum: 1 } } }]),
    Funding.countDocuments({ isDemo: true }),
  ]);
  if (!admin || !volunteer || !donor) throw new Error('Validation failed: demo accounts are missing or have wrong roles.');
  const statuses = new Set(byStatus.map((r: { _id: string }) => r._id));
  for (const s of ['pending', 'inprogress', 'done', 'canceled']) {
    if (!statuses.has(s)) throw new Error(`Validation failed: no donation requests with status "${s}".`);
  }

  console.log('\n✅ Seed summary');
  console.log(`   Users:             ${users.created} created, ${users.skipped} already existed`);
  console.log(`   Donation requests: ${donations.skipped ? 'already seeded (skipped)' : `${donations.created} created`}`);
  console.log(`   Demo funding:      ${payments.skipped ? 'already seeded (skipped)' : `${payments.created} created`} (${demoPayments} demo rows total, excluded from real totals)`);
  console.log(`   Totals:            ${await User.countDocuments()} users, ${await DonationRequest.countDocuments()} requests`);
  console.log('\n🔑 Demo logins');
  console.log('   admin@lifeflow.com      / Admin@123456');
  console.log('   volunteer@lifeflow.com  / Volunteer@123456');
  console.log('   donor@lifeflow.com      / Donor@123456');
}
