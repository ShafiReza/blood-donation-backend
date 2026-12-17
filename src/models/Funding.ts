import mongoose, { Schema } from 'mongoose';
import { PAYMENT_STATUSES } from '../types/index.js';

const fundingSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    amount: { type: Number, required: true, min: 1 },
    transactionId: { type: String, required: true, unique: true },
    currency: { type: String, default: 'BDT', uppercase: true },
    paymentGateway: { type: String, default: 'stripe' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'pending', required: true },
    stripeSessionId: { type: String, default: undefined },
    paymentIntentId: { type: String, default: undefined },
    validationData: { type: Schema.Types.Mixed, default: null },
    paidAt: { type: Date, default: null },
    /** Demo rows are labelled in the UI and excluded from every real funding total. */
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

// One Stripe PaymentIntent can only ever settle one payment (duplicate-transaction protection).
fundingSchema.index({ paymentIntentId: 1 }, { unique: true, partialFilterExpression: { paymentIntentId: { $type: 'string' } } });
fundingSchema.index({ stripeSessionId: 1 }, { unique: true, partialFilterExpression: { stripeSessionId: { $type: 'string' } } });
fundingSchema.index({ paymentStatus: 1, isDemo: 1, createdAt: -1 });

export const Funding = mongoose.model('Funding', fundingSchema);
