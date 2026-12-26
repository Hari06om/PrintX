import { Schema, model } from 'mongoose';

export const ROLES = ['student', 'shopkeeper', 'admin'];
export const ACCOUNT_STATUSES = ['active', 'suspended', 'deactivated'];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'student' },
    shopId: {
      type: Schema.Types.ObjectId,
      ref: 'Shop',
      required() {
        return this.role === 'shopkeeper';
      },
    },
    activeOrderCount: { type: Number, default: 0, min: 0, max: 3 }, // changed only with an order
    status: { type: String, enum: ACCOUNT_STATUSES, default: 'active' },
    tokenVersion: { type: Number, default: 0 }, // raising it ends every session of this account
    mustChangePassword: { type: Boolean, default: false }, // true after an admin sets a password
  },
  { timestamps: true },
);

export const User = model('User', userSchema);
