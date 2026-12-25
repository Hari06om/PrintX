import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';
import { emitOrderChanged } from '../socket.js';
import { AppError } from '../utils/AppError.js';
import { ownerFilter } from './order.service.js';
import * as storage from './storage.service.js';

// target status -> who may do it, where from, and what else happens
const shop = 'shopkeeper';
export const RULES = {
  cancelled: { role: 'student', from: ['pending'], freesSlot: true, ends: true },
  printing: { role: shop, from: ['pending'], freesSlot: false, ends: false },
  ready: { role: shop, from: ['printing'], freesSlot: true, ends: false },
  rejected: { role: shop, from: ['pending', 'printing'], freesSlot: true, ends: true },
  collected: { role: shop, from: ['ready'], freesSlot: false, ends: true },
  not_collected: { role: shop, from: ['ready'], freesSlot: false, ends: true },
};

/** Deletes the file of an ended order. `npm run cleanup` retries any that fail here. */
export async function deleteOrderFile(order) {
  try {
    await storage.deletePdf(order.file.publicId);
    await Order.updateOne({ _id: order._id }, { 'file.deletedAt': new Date() });
    return true;
  } catch (err) {
    console.error('File delete failed', String(order._id), err.message);
    return false;
  }
}

/** The only place that changes an order's status. */
export async function changeStatus({ orderId, to, user, reason, paymentReceived }) {
  const rule = Object.hasOwn(RULES, to) ? RULES[to] : undefined;
  if (!rule || rule.role !== user.role) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot make this change.');
  }
  const owner = ownerFilter(user);
  const now = new Date();
  const set = { status: to };
  if (rule.ends) set.endedAt = now;
  if (to === 'rejected') set.rejectionReason = reason;
  if (to === 'collected' && paymentReceived) {
    Object.assign(set, { paymentStatus: 'paid', paidAt: now });
  }

  let order;
  await mongoose.connection.transaction(async (session) => {
    order = await Order.findOneAndUpdate(
      { _id: orderId, ...owner, status: { $in: rule.from } }, // the race guard
      { $set: set, $push: { statusHistory: { status: to, at: now, by: user.id } } },
      { session, returnDocument: 'after' },
    ).select('+file.publicId');
    if (!order) {
      const exists = await Order.exists({ _id: orderId, ...owner }).session(session);
      throw exists
        ? new AppError(409, 'INVALID_TRANSITION', 'This order has already moved on.')
        : new AppError(404, 'NOT_FOUND', 'We could not find this order.');
    }
    if (rule.freesSlot) {
      await Shop.updateOne({ _id: order.shopId }, { $inc: { waitingCount: -1 } }, { session });
      await User.updateOne(
        { _id: order.studentId },
        { $inc: { activeOrderCount: -1 } },
        { session },
      );
    }
  });

  if (rule.ends) await deleteOrderFile(order);
  await emitOrderChanged(order);
  return order;
}
