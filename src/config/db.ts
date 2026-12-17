import mongoose from 'mongoose';
import { env } from './env.js';
import { User } from '../models/User.js';
import { DonationRequest } from '../models/DonationRequest.js';
import { Funding } from '../models/Funding.js';
import { ContactMessage } from '../models/ContactMessage.js';

mongoose.set('strictQuery', true);

// export async function connectDB(): Promise<void> {
//   try {
//     await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
//     console.log(`✅ MongoDB connected (${mongoose.connection.name})`);
//   } catch (err) {
//     console.error('❌ Could not connect to MongoDB. Check MONGODB_URI and that the database is reachable.');
//     console.error(`   ${(err as Error).message}`);
//     process.exit(1);
//   }
// }


export async function connectDB(): Promise<void> {
  try {
    if (mongoose.connection.readyState === 1) {
      return;
    }

    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`MongoDB connected (${mongoose.connection.name})`);
  } catch (err) {
    console.error('MongoDB connection failed:', err);
    throw err;
  }
}


/** Creates every index declared on the Mongoose models (safe to run repeatedly). */
// export async function ensureIndexes(): Promise<void> {
//   await Promise.all([User, DonationRequest, Funding, ContactMessage].map((m) => m.createIndexes()));
// }
export async function ensureIndexes(): Promise<void> {
  for (const model of [User, DonationRequest, Funding, ContactMessage]) {
    try {
      await model.createIndexes();
    } catch (err) {
      const code = (err as { code?: number }).code;
      if (code === 85 || code === 86) {
        console.warn(`⚠️  Index already exists on "${model.collection.name}"; keeping the existing one.`);
      } else {
        throw err;
      }
    }
  }
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
