import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { ACTIVE, ENDED, Order } from '../models/Order.js';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';
import { emitOrderChanged } from '../socket.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex, shortenFileName } from '../utils/text.js';
import { inspectFile } from './pdf.service.js';
import { scanFile } from './scan.service.js';
import { calculatePrice } from './pricing.service.js';
import * as storage from './storage.service.js';

export const MAX_ACTIVE_ORDERS = 3;
export const PAGE_SIZE = 20;

export async function createOrder({ studentId, requestId, input, file }) {
  const repeat = await Order.findOne({ studentId, requestId });
  if (repeat) return repeat; // double-click: same order back

  // Slow work happens before the transaction, which must stay short.
  const { pageCount, mimeType, extension } = await inspectFile(file);
  await scanFile(file.buffer);
  const publicId = await storage.uploadPdf(file.buffer, extension);

  let order;
  try {
    await mongoose.connection.transaction(async (session) => {
      // 1. Take a queue place AND a token in one atomic step.
      const shop = await Shop.findOneAndUpdate(
        {
          _id: input.shopId,
          isOpen: true,
          $expr: { $lt: ['$waitingCount', '$maxWaitingOrders'] },
        },
        { $inc: { waitingCount: 1, nextTokenNumber: 1 } },
        { session, returnDocument: 'before' }, // "before" holds the token this request reserved
      );
      if (!shop) throw new AppError(409, 'SHOP_UNAVAILABLE', 'This shop is full or closed.');

      // 2. Enforce the limit of 3 active orders.
      const student = await User.findOneAndUpdate(
        { _id: studentId, activeOrderCount: { $lt: MAX_ACTIVE_ORDERS } },
        { $inc: { activeOrderCount: 1 } },
        { session },
      );
      if (!student) throw new AppError(409, 'ACTIVE_LIMIT', 'You already have 3 active orders.');

      // 3. Save the order with its price snapshot.
      const { copies, colorMode, sides = 'single' } = input;
      const price = calculatePrice({ shop, pageCount, copies, colorMode, sides });
      [order] = await Order.create(
        [
          {
            studentId,
            requestId,
            shopId: shop._id,
            tokenNumber: shop.nextTokenNumber,
            file: {
              publicId,
              mimeType,
              originalName: shortenFileName(file.originalname),
              bytes: file.size,
            },
            pageCount,
            copies,
            options: { colorMode, sides },
            ...price,
            shopSnapshot: { name: shop.name, location: shop.location },
            collectionCode: randomBytes(24).toString('base64url'),
            statusHistory: [{ status: 'pending', at: new Date(), by: studentId }],
          },
        ],
        { session },
      );
    });
  } catch (err) {
    // The same request may already have succeeded: two clicks in parallel, or a commit whose
    // reply was lost. The twin can also surface here as "full" or "limit reached".
    const existing = await Order.findOne({ studentId, requestId }).select('+file.publicId');
    if (existing?.file.publicId !== publicId) {
      await storage
        .deletePdf(publicId)
        .catch((e) => console.error('Orphan file delete failed', publicId, e.message));
    }
    if (existing) return existing;
    throw err;
  }
  await emitOrderChanged(order); // only after commit
  return order;
}

/** Ownership is part of the query, so a forgotten check cannot leak an order. */
export function ownerFilter(user) {
  if (user.role === 'student') return { studentId: user.id };
  if (user.role === 'shopkeeper' && user.shopId) return { shopId: user.shopId };
  throw new AppError(403, 'FORBIDDEN', 'You do not have access to this.');
}

export async function findOwnedOrder(orderId, user, select = '') {
  const order = await Order.findOne({ _id: orderId, ...ownerFilter(user) })
    .select(select)
    .populate('studentId', 'name');
  if (!order) throw new AppError(404, 'NOT_FOUND', 'We could not find this order.');
  return order;
}

/** For the student who sent it and the shop that prints it, while the order is active. */
export async function openOrderFile(orderId, user) {
  const order = await findOwnedOrder(orderId, user, '+file.publicId');
  if (ENDED.includes(order.status)) {
    throw new AppError(409, 'INVALID_TRANSITION', 'This order has ended, so its file is deleted.');
  }
  const { publicId, mimeType, originalName } = order.file;
  return { stream: await storage.openPdf(publicId), mimeType, name: originalName };
}

export async function paginate(query, page) {
  const rows = await query
    .skip((page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE + 1) // one extra row tells whether another page exists
    .lean();
  return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

const LIST_FIELDS =
  'tokenNumber status file.originalName file.mimeType pageCount copies options ' +
  'totalPricePaise paymentStatus paymentMethod paidAt shopSnapshot rejectionReason createdAt endedAt';

const toListItem = (o) => ({
  id: String(o._id),
  tokenNumber: o.tokenNumber,
  status: o.status,
  fileName: o.file.originalName,
  pageCount: o.pageCount,
  copies: o.copies,
  options: o.options,
  totalPricePaise: o.totalPricePaise,
  paymentStatus: o.paymentStatus,
  paymentMethod: o.paymentMethod,
  paidAt: o.paidAt,
  createdAt: o.createdAt,
  endedAt: o.endedAt,
});

export async function listMyOrders(studentId, { page, group }) {
  const filter = { studentId };
  if (group) filter.status = { $in: group === 'active' ? ACTIVE : ENDED };
  const query = Order.find(filter).select(LIST_FIELDS).sort({ createdAt: -1, _id: -1 });
  const { rows, hasMore } = await paginate(query, page);
  return { orders: rows.map((o) => ({ ...toListItem(o), shop: o.shopSnapshot })), page, hasMore };
}

export async function listShopOrders(shopId, { page, status, token, q, from, to }) {
  const filter = { shopId };
  if (status) filter.status = { $in: status };
  if (token) filter.tokenNumber = token;
  if (from || to) {
    filter.endedAt = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
  }
  if (q) {
    const customers = await Order.distinct('studentId', { shopId });
    const matches = await User.find({
      _id: { $in: customers },
      name: { $regex: escapeRegex(q), $options: 'i' },
    }).distinct('_id');
    filter.$or = [{ studentId: { $in: matches } }];
    if (/^\d{1,9}$/.test(q)) filter.$or.push({ tokenNumber: Number(q) });
  }

  // Finished work reads newest first; the queue is worked through oldest first.
  const finished = status?.every((s) => ENDED.includes(s));
  const query = Order.find(filter)
    .select(`${LIST_FIELDS} studentId`)
    .sort(finished ? { endedAt: -1, _id: -1 } : { createdAt: 1, tokenNumber: 1 })
    .populate('studentId', 'name');

  const [{ rows, hasMore }, pending, printing, ready] = await Promise.all([
    paginate(query, page),
    ...['pending', 'printing', 'ready'].map((s) => Order.countDocuments({ shopId, status: s })),
  ]);
  return {
    orders: rows.map((o) => ({ ...toListItem(o), studentName: o.studentId?.name })),
    counts: { waiting: pending + printing, printing, ready },
    page,
    hasMore,
  };
}
