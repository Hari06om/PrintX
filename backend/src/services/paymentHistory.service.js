import { Types } from 'mongoose';
import { Payment } from '../models/Payment.js';
import { User } from '../models/User.js';
import { escapeRegex } from '../utils/text.js';
import { paginate } from './order.service.js';

const toId = (id) => new Types.ObjectId(id); // aggregate does not convert text

/** The list and the totals share this, so they always agree. */
function scope({ studentId, shopId, shopkeeperId, from, to }) {
  const filter = {};
  if (studentId) filter.studentId = toId(studentId);
  if (shopId) filter.shopId = toId(shopId);
  if (shopkeeperId) filter.shopkeeperIds = toId(shopkeeperId);
  if (from || to) filter.transactionDate = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
  return filter;
}

const toPaymentView = (p, role) => ({
  id: String(p._id),
  orderId: String(p.orderId),
  tokenNumber: p.tokenNumber,
  studentName: p.studentId?.name,
  shop: p.shopId && { id: String(p.shopId._id), name: p.shopId.name },
  ...(role === 'admin' && {
    studentId: p.studentId && String(p.studentId._id), // to show all payments of one student
    shopkeepers: p.shopkeeperIds.map(({ name }) => name),
  }),
  amountPaise: p.amountPaise,
  currency: p.currency,
  status: p.status,
  method: p.method,
  testMode: p.testMode,
  transactionId: p.razorpayPaymentId ?? p.failure?.razorpayPaymentId,
  razorpayOrderId: p.razorpayOrderId,
  transactionDate: p.transactionDate,
  verifiedAt: p.verification?.at,
  failure: p.failure?.description,
  refund: p.refund?.status && { status: p.refund.status, reason: p.refund.reason },
});

/** Names only: no email, no signature and nothing about the file. */
export async function listPayments({ page, status, q, ...period }, role) {
  const filter = scope(period);
  if (status) filter.status = status;
  if (q) {
    const students = { name: { $regex: escapeRegex(q), $options: 'i' } };
    if (period.shopId) {
      students._id = { $in: await Payment.distinct('studentId', { shopId: filter.shopId }) };
    }
    filter.$or = [
      { studentId: { $in: await User.find(students).distinct('_id') } },
      { razorpayPaymentId: q },
      { razorpayOrderId: q },
    ];
    if (/^\d{1,9}$/.test(q)) filter.$or.push({ tokenNumber: Number(q) });
  }
  const query = Payment.find(filter)
    .sort({ transactionDate: -1, _id: -1 })
    .populate('studentId shopId shopkeeperIds', 'name');
  const { rows, hasMore } = await paginate(query, page);
  return { payments: rows.map((p) => toPaymentView(p, role)), page, hasMore };
}

export async function paymentSummary(period) {
  const rows = await Payment.aggregate([
    { $match: scope(period) },
    { $group: { _id: '$status', count: { $sum: 1 }, paise: { $sum: '$amountPaise' } } },
  ]);
  const of = (status) => rows.find((r) => r._id === status) ?? { count: 0, paise: 0 };
  return {
    receivedPaise: of('successful').paise,
    refundedPaise: of('refunded').paise,
    successful: of('successful').count,
    pending: of('pending').count,
    failed: of('failed').count,
    refunded: of('refunded').count,
  };
}
