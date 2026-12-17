import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { BLOOD_GROUPS, ROLES, USER_STATUSES } from '../types/index.js';

/**
 * This model maps onto the "user" collection managed by Better Auth.
 * Better Auth owns credentials (stored hashed in the "account" collection);
 * we add role/status/blood-group/location fields on the same document.
 */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String, default: null },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    district: { type: String, required: true, trim: true },
    upazila: { type: String, required: true, trim: true },
    role: { type: String, enum: ROLES, default: 'donor', required: true },
    status: { type: String, enum: USER_STATUSES, default: 'active', required: true },
  },
  { timestamps: true, collection: 'user', versionKey: false },
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ status: 1, bloodGroup: 1, district: 1, upazila: 1 });
userSchema.index({ createdAt: -1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = mongoose.model('User', userSchema);
