import { Order } from '../models/Order.js';
import { AppError } from '../utils/AppError.js';

const LABELS = {
  pending: 'is still waiting to be printed',
  printing: 'is still being printed',
  collected: 'was already collected',
  not_collected: 'was closed as not collected',
  cancelled: 'was cancelled',
  rejected: 'was rejected',
};

/** Finds the order for a scanned code. It never collects it: the shopkeeper confirms that. */
export async function verifyCode({ code, shopId }) {
  const order = await Order.findOne({ collectionCode: code }).populate('studentId', 'name');
  if (!order) throw new AppError(404, 'NOT_FOUND', 'This QR code is not a PrintX order.');
  if (String(order.shopId) !== shopId) {
    throw new AppError(403, 'WRONG_SHOP', 'This order belongs to another shop.');
  }
  // The update repeats the status check, so a collection at the same moment still wins.
  const { modifiedCount } = await Order.updateOne(
    { _id: order._id, status: 'ready' },
    { qrVerifiedAt: new Date() },
  );
  if (modifiedCount === 0) {
    const now = await Order.findById(order._id).lean();
    throw new AppError(
      409,
      'NOT_READY',
      `Token ${now.tokenNumber} ${LABELS[now.status] ?? 'is not ready'}.`,
      {
        status: now.status,
        tokenNumber: now.tokenNumber,
        at: now.statusHistory.at(-1)?.at,
      },
    );
  }
  return {
    id: order.id,
    tokenNumber: order.tokenNumber,
    status: 'ready',
    studentName: order.studentId?.name,
    fileName: order.file.originalName,
    pageCount: order.pageCount,
    copies: order.copies,
    options: order.options,
    totalPricePaise: order.totalPricePaise,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
  };
}
