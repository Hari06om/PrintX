import { findOwnedOrder } from '../services/order.service.js';
import { toOrderView } from '../services/orderView.service.js';
import * as history from '../services/paymentHistory.service.js';
import * as payments from '../services/payment.service.js';
import { isWebhookSignature } from '../services/razorpay.service.js';
import { AppError } from '../utils/AppError.js';
import { adminPaymentsQuery, myPaymentsQuery, shopPaymentsQuery } from '../validators.js';

export async function start(req, res) {
  const checkout = await payments.startPayment({ orderId: req.params.id, user: req.user });
  res.status(201).json({ checkout });
}

async function sendOutcome(req, res, payment) {
  const order = await findOwnedOrder(req.params.id, req.user);
  res.json({ paymentStatus: payment.status, order: await toOrderView(order, req.user) });
}

export async function verify(req, res) {
  const { razorpayPaymentId, signature } = req.body;
  const proof = { orderId: req.params.id, user: req.user, razorpayPaymentId, signature };
  await sendOutcome(req, res, await payments.verifyPayment(proof));
}

export async function check(req, res) {
  const { id: orderId } = req.params;
  await sendOutcome(req, res, await payments.checkPayment({ orderId, user: req.user }));
}

// The student too comes from the session only.
const own = (req) => ({ ...myPaymentsQuery.parse(req.query), studentId: req.user.id });

export async function listMine(req, res) {
  res.json(await history.listPayments(own(req), req.user.role));
}
export async function summaryMine(req, res) {
  res.json({ summary: await history.paymentSummary(own(req)) });
}

// The shop always comes from the session, never from the address.
const ownShop = (req) => ({ ...shopPaymentsQuery.parse(req.query), shopId: req.user.shopId });

export async function listForShop(req, res) {
  res.json(await history.listPayments(ownShop(req), req.user.role));
}
export async function summaryForShop(req, res) {
  res.json({ summary: await history.paymentSummary(ownShop(req)) });
}
export async function listForAdmin(req, res) {
  res.json(await history.listPayments(adminPaymentsQuery.parse(req.query), req.user.role));
}
export async function summaryForAdmin(req, res) {
  res.json({ summary: await history.paymentSummary(adminPaymentsQuery.parse(req.query)) });
}

/** Called by Razorpay. An answer other than 2xx makes it try again later. */
export async function webhook(req, res) {
  if (!isWebhookSignature(req.body, req.get('X-Razorpay-Signature'))) {
    throw new AppError(400, 'BAD_SIGNATURE', 'Unknown sender.');
  }
  try {
    await payments.handleEvent(JSON.parse(req.body));
  } catch (err) {
    if (err.code !== 'PAYMENT_NOT_VERIFIED') throw err; // that one would never succeed
  }
  res.json({ ok: true });
}
