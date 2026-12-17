import mongoose, { Schema } from 'mongoose';
import { BLOOD_GROUPS, DONATION_STATUSES } from '../types/index.js';

const donationRequestSchema = new Schema(
  {
    requester: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requesterName: { type: String, required: true, trim: true },
    requesterEmail: { type: String, required: true, lowercase: true, trim: true },
    recipientName: { type: String, required: true, trim: true, maxlength: 100 },
    recipientDistrict: { type: String, required: true, trim: true },
    recipientUpazila: { type: String, required: true, trim: true },
    hospitalName: { type: String, required: true, trim: true, maxlength: 150 },
    fullAddress: { type: String, required: true, trim: true, maxlength: 300 },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    donationDate: { type: Date, required: true },
    donationTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    requestMessage: { type: String, required: true, trim: true, maxlength: 1000 },
    donationStatus: { type: String, enum: DONATION_STATUSES, default: 'pending', required: true },
    donor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    donorName: { type: String, default: null },
    donorEmail: { type: String, default: null },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

donationRequestSchema.index({ requester: 1, createdAt: -1 });
donationRequestSchema.index({ donationStatus: 1, createdAt: -1 });
donationRequestSchema.index({ bloodGroup: 1, recipientDistrict: 1, recipientUpazila: 1 });
donationRequestSchema.index({ isDemo: 1 });

export const DonationRequest =
  mongoose.model('DonationRequest', donationRequestSchema);
