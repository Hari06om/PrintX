import mongoose from 'mongoose';
import { ENDED, Order } from '../models/Order.js';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';
import { emitOrderChanged } from '../socket.js';
import { AppError } from '../utils/AppError.js';
import { audit } from '../utils/audit.js';
import { ownerFilter } from './order.service.js';
import { oweRefund, sendRefund } from './payment.service.js';
import * as storage from './storage.service.js';

// The only file that changes an order's status.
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

/**
 * Deletes the file of an ended order. The status is read again first, so no caller can remove
 * the file of an order that is still active. `npm run cleanup` retries any that fail here.
 */
export async function deleteOrderFile(order) {
  try {
    if (!(await Order.exists({ _id: order._id, status: { $in: ENDED } }))) {
      console.error('Kept the file of an active order', String(order._id));
      return false;
    }
    await storage.deletePdf(order.file.publicId);
    await Order.updateOne({ _id: order._id }, { 'file.deletedAt': new Date() });
    audit('file.deleted', { orderId: String(order._id) });
    return true;
  } catch (err) {
    console.error('File delete failed', String(order._id), err.message);
    return false;
  }
}

/** Moves one order that still matches `filter`, with its counters. Null when none matches. */
async function move({ filter, set, by, rule }) {
  const at = new Date();
  const change = {
    $set: { ...set, ...(rule.ends && { endedAt: at }) },
    $push: { statusHistory: { status: set.status, at, by } },
  };
  let order;
  let refund;
  await mongoose.connection.transaction(async (session) => {
    refund = null;
    order = await Order.findOneAndUpdate(filter, change, {
      session,
      returnDocument: 'after',
    }).select('+file.publicId');
    if (!order) return;
    // Nothing was handed over, so money that was paid online goes back.
    const paidOnline = order.paymentStatus === 'paid' && order.paymentMethod === 'online';
    if (paidOnline && ['cancelled', 'rejected'].includes(order.status)) {
      refund = await oweRefund({ orderId: order._id }, order.status, session);
      if (refund) {
        order.paymentStatus = 'refunded';
        await Order.updateOne({ _id: order._id }, { paymentStatus: 'refunded' }, { session });
      }
    }
    if (!rule.freesSlot) return;
    await Shop.updateOne({ _id: order.shopId }, { $inc: { waitingCount: -1 } }, { session });
    await User.updateOne({ _id: order.studentId }, { $inc: { activeOrderCount: -1 } }, { session });
  });
  if (!order) return null;
  if (rule.ends) await deleteOrderFile(order);
  if (refund) await sendRefund(refund);
  await emitOrderChanged(order);
  return order;
}

/** A person moves an order on. */
export async function changeStatus({ orderId, to, user, reason, paymentReceived }) {
  const rule = Object.hasOwn(RULES, to) ? RULES[to] : undefined;
  if (!rule || rule.role !== user.role) {
    throw new AppError(403, 'FORBIDDEN', 'You cannot make this change.');
  }
  const mine = { _id: orderId, ...ownerFilter(user) };
  const set = { status: to };
  if (to === 'rejected') set.rejectionReason = reason;
  const filter = { ...mine, status: { $in: rule.from } }; // the race guard
  if (to === 'collected' && paymentReceived) {
    if (await Order.exists({ ...mine, paymentStatus: 'paid' })) {
      throw new AppError(409, 'ALREADY_PAID', 'This order was paid online. Take no money for it.');
    }
    Object.assign(set, { paymentStatus: 'paid', paymentMethod: 'counter', paidAt: new Date() });
    filter.paymentStatus = 'unpaid'; // an online payment at this moment wins
  }
  const order = await move({ filter, set, by: user.id, rule });
  if (order) return order;
  throw (await Order.exists(mine))
    ? new AppError(409, 'INVALID_TRANSITION', 'This order has already moved on.')
    : new AppError(404, 'NOT_FOUND', 'We could not find this order.');
}

/** Closes an order nobody touched since `before`. One that moved a moment ago no longer matches. */
export async function expireOrder({ orderId, status, before }) {
  const to = status === 'ready' ? 'not_collected' : 'cancelled';
  const order = await move({
    filter: { _id: orderId, status, updatedAt: { $lt: before } },
    set: { status: to, expired: true },
    // A Ready order gave its queue place back already.
    rule: { ends: true, freesSlot: status !== 'ready' },
  });
  if (order) audit('order.expired', { orderId: String(orderId), from: status });
  return Boolean(order);
}
