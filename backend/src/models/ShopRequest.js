import { Schema, model } from 'mongoose';

const THIRTY_DAYS = 30 * 24 * 60 * 60;

/** A shop that wants to join. Approving it creates the shop and the account and removes this. */
const shopRequestSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    shopName: { type: String, required: true },
    location: { type: String, required: true },
    pricing: {
      bwPerPagePaise: { type: Number, required: true },
      colorPerPagePaise: { type: Number, required: true },
    },
    status: { type: String, enum: ['pending', 'declined'], default: 'pending' },
    declinedAt: Date,
  },
  { timestamps: true },
);
// MongoDB deletes a declined request by itself. Pending ones have no date and stay.
shopRequestSchema.index({ declinedAt: 1 }, { expireAfterSeconds: THIRTY_DAYS });

export const ShopRequest = model('ShopRequest', shopRequestSchema);
