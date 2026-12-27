import mongoose from 'mongoose';
import { ACTIVE, Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { User } from '../models/User.js';
import { emitOrderChanged } from '../socket.js';
import { AppError } from '../utils/AppError.js';
import { audit } from '../utils/audit.js';
import { findOwnedOrder } from './order.service.js';
import * as razorpay from './razorpay.service.js';

const MIN_PAISE = 100; // Razorpay takes nothing below one rupee
const OPEN = ['pending', 'failed'];
const DAY_MS = 24 * 60 * 60 * 1000;

const isPayable = (order) =>
  ACTIVE.includes(order.status) &&
  order.paymentStatus === 'unpaid' &&
  order.totalPricePaise >= MIN_PAISE;

/** What a student sees beside an order: whether it can be paid, and how the last attempt ended. */
export async function withPaymentInfo(orders) {
  const unpaid = orders.filter((o) => o.paymentStatus === 'unpaid').map((o) => o.id);
  const attempts = unpaid.length
    ? await Payment.find({ orderId: { $in: unpaid }, status: { $in: OPEN } })
        .select('orderId status')
        .lean()
    : [];
  const statusOf = new Map(attempts.map((p) => [String(p.orderId), p.status]));
  return orders.map((order) => ({
    ...order,
    canPayOnline: razorpay.paymentsOn() && isPayable(order),
    onlinePaymentOff: !razorpay.paymentsOn() && isPayable(order),
    paymentAttempt: statusOf.get(order.id), // pending or failed
  }));
}

/** Razorpay's number, for the receipt. */
export async function transactionIdOf(order) {
  if (order.paymentMethod !== 'online') return undefined;
  const payment = await Payment.findOne({ orderId: order._id }).select('razorpayPaymentId').lean();
  return payment?.razorpayPaymentId;
}

const notVerified = () =>
  new AppError(422, 'PAYMENT_NOT_VERIFIED', 'This payment could not be confirmed.');
const alreadyPaid = () => new AppError(409, 'ALREADY_PAID', 'This order is already paid.');

async function createPayment(order) {
  const shopId = order.shopId;
  const [remote, shopkeeperIds] = await Promise.all([
    razorpay.createRazorpayOrder({
      amountPaise: order.totalPricePaise, // from the saved order, never from the browser
      currency: 'INR',
      receipt: order.id,
      notes: { orderId: order.id, shopId: String(shopId) },
    }),
    User.find({ shopId, role: 'shopkeeper', status: { $nin: ['suspended', 'deactivated'] } })
      .distinct('_id')
      .exec(),
  ]);
  try {
    return await Payment.create({
      orderId: order.id,
      studentId: order.studentId._id ?? order.studentId,
      shopId,
      shopkeeperIds,
      tokenNumber: order.tokenNumber,
      amountPaise: order.totalPricePaise,
      currency: 'INR',
      testMode: razorpay.isTestMode(),
      razorpayOrderId: remote.id,
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    return Payment.findOne({ orderId: order.id }); // two clicks: both use the first one
  }
}

/** What the browser needs to open Razorpay's checkout. The key id is public; the secret is not. */
export async function startPayment({ orderId, user }) {
  const order = await findOwnedOrder(orderId, user);
  if (order.paymentStatus !== 'unpaid') throw alreadyPaid();
  if (!razorpay.paymentsOn() || !isPayable(order)) {
    throw new AppError(409, 'PAYMENT_NOT_POSSIBLE', 'This order cannot be paid online.');
  }
  let payment = await Payment.findOne({ orderId });
  if (payment && OPEN.includes(payment.status) && payment.testMode !== razorpay.isTestMode()) {
    await Payment.deleteOne({ _id: payment._id, status: { $in: OPEN } }); // from the other keys
    payment = null;
  }
  // The last attempt may have succeeded without the browser hearing of it.
  if (payment) payment = await checkWithRazorpay(payment);
  else payment = await createPayment(order);
  if (!OPEN.includes(payment.status)) throw alreadyPaid();
  await Payment.updateOne(
    { _id: payment._id, status: 'failed' },
    { status: 'pending', transactionDate: new Date() },
  );
  return {
    keyId: razorpay.keyId(),
    razorpayOrderId: payment.razorpayOrderId,
    amountPaise: payment.amountPaise,
    currency: payment.currency,
  };
}

/** Some accounts only reserve the money. It is ours after a capture. */
async function captured(attempt) {
  if (attempt.status !== 'authorized') return attempt;
  try {
    return await razorpay.capturePayment(attempt);
  } catch {
    return razorpay.getPayment(attempt.id); // captured by the other caller meanwhile
  }
}

/**
 * The only place that marks an order as paid. `attempt` comes from Razorpay itself: asked for, or
 * in a signed webhook. Running it twice, also at the same moment, changes nothing the second time.
 */
async function settle(payment, attempt, { source, signature }) {
  if (
    attempt.order_id !== payment.razorpayOrderId ||
    attempt.amount !== payment.amountPaise ||
    attempt.currency !== payment.currency
  ) {
    audit('payment.mismatch', { paymentId: payment.id, orderId: String(payment.orderId) });
    throw notVerified();
  }
  const done = await captured(attempt);
  if (done.status !== 'captured') throw notVerified();

  let settled;
  let order;
  await mongoose.connection.transaction(async (session) => {
    const now = new Date();
    order = null;
    settled = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $in: OPEN } },
      {
        $set: {
          status: 'successful',
          razorpayPaymentId: done.id,
          method: done.method,
          transactionDate: now,
          verification: { source, at: now },
          ...(signature && { razorpaySignature: signature }),
        },
        $unset: { failure: 1 },
      },
      { session, returnDocument: 'after' },
    );
    if (!settled) return;
    order = await Order.findOneAndUpdate(
      {
        _id: payment.orderId,
        paymentStatus: 'unpaid',
        totalPricePaise: done.amount,
        status: { $in: [...ACTIVE, 'collected'] },
      },
      { paymentStatus: 'paid', paymentMethod: 'online', paidAt: now },
      { session, returnDocument: 'after' },
    );
    // Cancelled, or paid at the counter, while the student was paying: the money goes back.
    if (!order) settled = await oweRefund({ _id: payment._id }, 'order_closed', session);
  });
  if (!settled) return Payment.findById(payment._id);
  audit('payment.successful', { paymentId: payment.id, orderId: String(payment.orderId), source });
  if (order) await emitOrderChanged(order);
  else await sendRefund(settled);
  return Payment.findById(payment._id);
}

/** A failed attempt never overrules a success, and the student may try again. */
async function markFailed(payment, attempt) {
  await Payment.updateOne(
    { _id: payment._id, status: 'pending' },
    {
      status: 'failed',
      method: attempt.method,
      transactionDate: new Date(),
      failure: {
        code: attempt.error_code,
        description: attempt.error_description,
        razorpayPaymentId: attempt.id,
      },
    },
  );
}

/** Asks Razorpay what happened, for when neither the browser nor the webhook told us. */
async function checkWithRazorpay(payment) {
  if (!OPEN.includes(payment.status)) return payment;
  const attempts = await razorpay.listAttempts(payment.razorpayOrderId);
  const good = attempts.find(({ status }) => status === 'captured' || status === 'authorized');
  if (good) return settle(payment, good, { source: 'check' });
  const [last] = attempts.toSorted((a, b) => b.created_at - a.created_at);
  if (last?.status === 'failed') await markFailed(payment, last);
  return Payment.findById(payment._id);
}

const findOwnPayment = async (orderId, user) => {
  const payment = await Payment.findOne({ orderId, studentId: user.id });
  if (!payment) throw new AppError(404, 'NOT_FOUND', 'We could not find this payment.');
  return payment;
};

/** After the checkout. The signature proves the message, Razorpay's own record proves the money. */
export async function verifyPayment({ orderId, user, razorpayPaymentId, signature }) {
  const payment = await findOwnPayment(orderId, user);
  const { razorpayOrderId } = payment; // ours, never the one the browser sends
  if (!razorpay.isCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })) {
    audit('payment.badSignature', { paymentId: payment.id, userId: user.id });
    throw notVerified();
  }
  if (!OPEN.includes(payment.status)) return payment; // the webhook was faster
  const attempt = await razorpay.getPayment(razorpayPaymentId);
  return settle(payment, attempt, { source: 'checkout', signature });
}

export const checkPayment = async ({ orderId, user }) =>
  checkWithRazorpay(await findOwnPayment(orderId, user));

/* Refunds. The database first says that the money is owed, together with the change that caused it.
   Then Razorpay is asked. If that fails, tidyPayments asks again. */

export function oweRefund(filter, reason, session) {
  const now = new Date();
  return Payment.findOneAndUpdate(
    { ...filter, status: 'successful' },
    {
      status: 'refunded',
      transactionDate: now,
      refund: { status: 'pending', reason, requestedAt: now },
    },
    { session, returnDocument: 'after' },
  );
}

async function saveRefund(payment, { id, status }) {
  await Payment.updateOne(
    { _id: payment._id, status: 'refunded', 'refund.status': { $ne: 'processed' } },
    {
      'refund.id': id,
      'refund.status': status,
      ...(status === 'processed' && { 'refund.processedAt': new Date() }),
    },
  );
  audit(`payment.refund.${status}`, { paymentId: payment.id });
}

export async function sendRefund(payment) {
  try {
    const { razorpayPaymentId: paymentId, amountPaise } = payment;
    await saveRefund(
      payment,
      payment.refund.id
        ? await razorpay.getRefund(payment.refund.id)
        : await razorpay.createRefund({ paymentId, amountPaise, key: payment.id }),
    );
  } catch (err) {
    console.error('Refund will be tried again', payment.id, err.message);
  }
}

/** A refund that Razorpay finished, also one that was started in its dashboard. */
async function refundProcessed(payment, { id, amount }) {
  if (amount !== payment.amountPaise) {
    audit('payment.partialRefund', { paymentId: payment.id }); // stays "successful"
    return;
  }
  let order;
  await mongoose.connection.transaction(async (session) => {
    await oweRefund({ _id: payment._id }, 'razorpay_dashboard', session);
    order = await Order.findOneAndUpdate(
      { _id: payment.orderId, paymentStatus: 'paid', paymentMethod: 'online' },
      { paymentStatus: 'refunded' },
      { session, returnDocument: 'after' },
    );
  });
  await saveRefund(payment, { id, status: 'processed' });
  if (order) await emitOrderChanged(order);
}

/** One signed message from Razorpay. It may come twice, late, or in another order. */
export async function handleEvent({ event, payload }) {
  const attempt = payload?.payment?.entity;
  const refund = payload?.refund?.entity;
  if (event.startsWith('refund.')) {
    const payment = refund && (await Payment.findOne({ razorpayPaymentId: refund.payment_id }));
    if (!payment) return;
    if (event === 'refund.processed') await refundProcessed(payment, refund);
    if (event === 'refund.failed' && payment.refund?.id === refund.id) {
      await saveRefund(payment, { id: refund.id, status: 'failed' });
    }
    return;
  }
  const payment = attempt && (await Payment.findOne({ razorpayOrderId: attempt.order_id }));
  if (!payment) return; // the Razorpay account may serve other sites too
  if (event === 'payment.failed') await markFailed(payment, attempt);
  if (['payment.captured', 'payment.authorized', 'order.paid'].includes(event)) {
    if (OPEN.includes(payment.status)) await settle(payment, attempt, { source: 'webhook' });
  }
}

/** Catches what a lost webhook or an outage left behind. One problem never stops the others. */
export async function tidyPayments() {
  if (!razorpay.paymentsOn()) return;
  const testMode = razorpay.isTestMode();
  const owed = await Payment.find({ testMode, status: 'refunded', 'refund.status': 'pending' });
  for (const payment of owed) await sendRefund(payment);
  const limit = new Date(Date.now() - 3 * DAY_MS);
  for (const payment of await Payment.find({ testMode, status: 'pending' })) {
    try {
      const { status } = await checkWithRazorpay(payment);
      if (status !== 'pending' || payment.transactionDate > limit) continue;
      // Never finished. If the money still arrives, it counts all the same.
      await markFailed(payment, { error_description: 'The student did not finish paying.' });
    } catch (err) {
      console.error('Payment check failed', payment.id, err.message);
    }
  }
}
