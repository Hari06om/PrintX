import { ENDED } from '../../utils/statusMeta.js';

export const PAYMENT_LABELS = {
  successful: 'Successful',
  pending: 'Pending',
  failed: 'Failed',
  refunded: 'Refunded',
};

/** Payment of an order, apart from its print status. Nothing is due once it ended unpaid. */
export function orderPayment({ paymentStatus, paymentAttempt, status }) {
  if (paymentStatus === 'paid') return ['successful', 'Paid'];
  if (paymentStatus === 'refunded') return ['refunded', 'Refunded'];
  if (ENDED.includes(status)) return null;
  if (paymentAttempt === 'failed') return ['failed', 'Payment failed'];
  if (paymentAttempt === 'pending') return ['pending', 'Payment pending'];
  return ['pending', 'Unpaid'];
}

export const PAYMENT_OPTIONS = [['', 'All statuses'], ...Object.entries(PAYMENT_LABELS)];
