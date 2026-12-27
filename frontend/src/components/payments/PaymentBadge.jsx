import { Check, CircleAlert, Clock, Undo2 } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { orderPayment, PAYMENT_LABELS } from './labels.js';

const LOOKS = {
  successful: { icon: Check, className: 'text-ready bg-ready-soft' },
  pending: { icon: Clock, className: 'text-wait bg-wait-soft' },
  failed: { icon: CircleAlert, className: 'text-danger bg-danger-soft' },
  refunded: { icon: Undo2, className: 'text-done bg-done-soft' },
};

export const PaymentBadge = ({ status, label = PAYMENT_LABELS[status] }) => (
  <Badge {...LOOKS[status]}>{label}</Badge>
);

/** Beside the print status, never instead of it. */
export function OrderPaymentBadge({ order }) {
  const [status, label] = orderPayment(order) ?? [];
  return status ? <PaymentBadge status={status} label={label} /> : null;
}
