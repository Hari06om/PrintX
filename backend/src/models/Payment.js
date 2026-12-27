import { Schema, model } from 'mongoose';

export const PAYMENT_STATUSES = ['pending', 'successful', 'failed', 'refunded'];

const id = Schema.Types.ObjectId;

/** An online payment. One for each print order: a second attempt reuses it. */
const paymentSchema = new Schema(
  {
    orderId: { type: id, ref: 'Order', required: true, unique: true },
    studentId: { type: id, ref: 'User', required: true },
    shopId: { type: id, ref: 'Shop', required: true },
    shopkeeperIds: [{ type: id, ref: 'User' }], // who ran the shop at that time
    tokenNumber: { type: Number, required: true },
    amountPaise: { type: Number, required: true, min: 100 },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'pending' },
    method: String, // upi, card, netbanking, ...
    testMode: { type: Boolean, required: true },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: String,
    razorpaySignature: { type: String, select: false },
    transactionDate: { type: Date, default: Date.now }, // when the status last changed
    verification: { _id: false, source: String, at: Date }, // checkout, webhook or check
    failure: { _id: false, code: String, description: String, razorpayPaymentId: String },
    // "refunded" says the money is owed back; this says how far that is.
    refund: {
      _id: false,
      id: String,
      status: { type: String, enum: ['pending', 'processed', 'failed'] },
      reason: String,
      requestedAt: Date,
      processedAt: Date,
    },
  },
  { timestamps: true },
);

paymentSchema.index(
  { razorpayPaymentId: 1 },
  { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: 'string' } } },
);
paymentSchema.index({ shopId: 1, transactionDate: -1 }); // the shop's history
paymentSchema.index({ transactionDate: -1 }); // the admin's history

export const Payment = model('Payment', paymentSchema);
