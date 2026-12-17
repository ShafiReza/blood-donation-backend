import mongoose, { Schema } from 'mongoose';

const contactSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true, versionKey: false },
);
contactSchema.index({ createdAt: -1 });

export const ContactMessage = mongoose.model('ContactMessage', contactSchema);
