import { Types } from 'mongoose';
import { Order } from '../models/Order.js';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';
import { escapeRegex } from '../utils/text.js';
import { paginate } from './order.service.js';

// The admin sees orders and money, never documents. A file name can say as much as the file, so
// nothing under `file` is even read here.
const FIELDS =
  'tokenNumber status pageCount copies options totalPricePaise paymentStatus paymentMethod paidAt ' +
  'shopSnapshot expired createdAt endedAt studentId';

/** The list and the totals use the same period and shop, so they always agree. */
function periodFilter({ from, to, shopId }) {
  const filter = {};
  if (shopId) filter.shopId = new Types.ObjectId(shopId); // aggregate does not convert text
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
  return filter;
}

export async function listOrders({ page, status, payment, q, ...period }) {
  const filter = periodFilter(period);
  if (status) filter.status = { $in: status };
  if (payment) filter.paymentStatus = payment;
  if (q) {
    const name = { $regex: escapeRegex(q), $options: 'i' };
    filter.$or = [{ studentId: { $in: await User.find({ name }).distinct('_id') } }];
    if (/^\d{1,9}$/.test(q)) filter.$or.push({ tokenNumber: Number(q) });
  }
  const query = Order.find(filter)
    .select(FIELDS)
    .sort({ createdAt: -1, _id: -1 })
    .populate('studentId', 'name');
  const { rows, hasMore } = await paginate(query, page);
  const orders = rows.map(({ _id, studentId, shopSnapshot, ...order }) => ({
    ...order,
    id: String(_id),
    studentName: studentId?.name,
    shop: shopSnapshot,
  }));
  return { orders, page, hasMore };
}

const PAID = { $eq: ['$paymentStatus', 'paid'] };
const COLLECTED = { $eq: ['$status', 'collected'] };
const sumIf = (condition, value) => ({ $sum: { $cond: [condition, value, 0] } });
const NUMBERS = ['orders', 'collected', 'paidPaise', 'unrecordedPaise'];

/** Orders placed in the period. "Unrecorded" was handed over without a payment being ticked. */
export async function summary(period) {
  const rows = await Order.aggregate([
    { $match: periodFilter(period) },
    {
      $group: {
        _id: '$shopId',
        orders: { $sum: 1 },
        collected: sumIf(COLLECTED, 1),
        paidPaise: sumIf(PAID, '$totalPricePaise'),
        unrecordedPaise: sumIf({ $and: [COLLECTED, { $not: [PAID] }] }, '$totalPricePaise'),
      },
    },
  ]);
  const names = await Shop.find({ _id: { $in: rows.map((r) => r._id) } })
    .select('name')
    .lean();
  const nameOf = new Map(names.map((shop) => [String(shop._id), shop.name]));
  const shops = rows
    .map(({ _id, ...numbers }) => ({ id: String(_id), name: nameOf.get(String(_id)), ...numbers }))
    .sort((a, b) => b.paidPaise - a.paidPaise || b.orders - a.orders);
  const total = (key) => shops.reduce((sum, shop) => sum + shop[key], 0);
  return { ...Object.fromEntries(NUMBERS.map((key) => [key, total(key)])), shops };
}
