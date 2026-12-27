import { Schema, model } from 'mongoose';

export const STATUSES = [
  'pending',
  'printing',
  'ready',
  'collected',
  'not_collected',
  'cancelled',
  'rejected',
];
export const WAITING = ['pending', 'printing']; // these hold a queue place
export const ACTIVE = ['pending', 'printing', 'ready'];
export const ENDED = ['collected', 'not_collected', 'cancelled', 'rejected'];

const id = Schema.Types.ObjectId;

const orderSchema = new Schema(
  {
    studentId: { type: id, ref: 'User', required: true },
    shopId: { type: id, ref: 'Shop', required: true },
    requestId: { type: String, required: true }, // idempotency key
    tokenNumber: { type: Number, required: true },
    status: { type: String, enum: STATUSES, default: 'pending' },
    file: {
      publicId: { type: String, required: true, select: false },
      originalName: { type: String, required: true, maxlength: 120 },
      mimeType: { type: String, default: 'application/pdf' },
      bytes: { type: Number, required: true },
      deletedAt: Date,
    },
    pageCount: { type: Number, required: true, min: 1 },
    copies: { type: Number, required: true, min: 1, max: 50 },
    options: {
      colorMode: { type: String, enum: ['bw', 'color'], required: true },
      sides: { type: String, enum: ['single', 'double'], default: 'single' },
    },
    unitPricePaise: { type: Number, required: true }, // price snapshot
    totalPricePaise: { type: Number, required: true },
    shopSnapshot: { name: String, location: String }, // for old receipts
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid' },
    paymentMethod: { type: String, enum: ['counter', 'online'] }, // none on old orders: counter
    paidAt: Date,
    rejectionReason: { type: String, maxlength: 200 },
    collectionCode: { type: String, required: true, select: false },
    qrVerifiedAt: Date,
    expired: { type: Boolean }, // closed by cleanup, not by a person
    endedAt: Date, // set with the final status; used by "Finished today" and search
    statusHistory: [{ _id: false, status: String, at: Date, by: id }],
  },
  { timestamps: true },
);

orderSchema.index({ shopId: 1, status: 1, createdAt: 1 }); // shop queue
orderSchema.index({ studentId: 1, createdAt: -1 }); // My orders
orderSchema.index({ shopId: 1, tokenNumber: 1 }, { unique: true }); // no duplicate token
orderSchema.index({ studentId: 1, requestId: 1 }, { unique: true }); // no double order
orderSchema.index({ collectionCode: 1 }, { unique: true }); // QR lookup
orderSchema.index({ shopId: 1, endedAt: -1 }); // finished orders
orderSchema.index({ createdAt: -1 }); // the admin's order list

export const Order = model('Order', orderSchema);
