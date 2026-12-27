import { Order, WAITING } from '../models/Order.js';
import { Shop } from '../models/Shop.js';
import { withPaymentInfo } from './payment.service.js';

const refId = (ref) => String(ref?._id ?? ref);

/** The only full shape of an order that leaves the server. File IDs are never included. */
export async function toOrderView(order, user) {
  const view = {
    id: order.id,
    shopId: refId(order.shopId),
    tokenNumber: order.tokenNumber,
    status: order.status,
    fileName: order.file.originalName,
    pageCount: order.pageCount,
    copies: order.copies,
    options: order.options,
    shop: order.shopSnapshot,
    unitPricePaise: order.unitPricePaise,
    totalPricePaise: order.totalPricePaise,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    paidAt: order.paidAt,
    rejectionReason: order.rejectionReason,
    expired: order.expired,
    statusHistory: order.statusHistory.map(({ status, at }) => ({ status, at })),
    createdAt: order.createdAt,
  };
  if (user.role === 'student') Object.assign(view, (await withPaymentInfo([view]))[0]);
  if (user.role === 'shopkeeper') view.studentName = order.studentId?.name;

  if (WAITING.includes(order.status)) {
    const [ahead, shop] = await Promise.all([
      Order.countDocuments({
        shopId: order.shopId,
        status: { $in: WAITING },
        tokenNumber: { $lt: order.tokenNumber },
      }),
      Shop.findById(order.shopId).select('avgMinutesPerOrder').lean(),
    ]);
    view.queuePosition = ahead + 1;
    view.estimatedWaitMinutes = view.queuePosition * (shop?.avgMinutesPerOrder ?? 0);
  }
  if (order.status === 'ready' && user.role === 'student') {
    const secret = await Order.findById(order.id).select('+collectionCode').lean();
    // The status may have changed since `order` was read; the code is only for Ready.
    if (secret.status === 'ready') view.collectionCode = secret.collectionCode;
  }
  return view;
}
