import { CircleCheck, CreditCard } from 'lucide-react';
import { Link } from 'react-router';
import { usePayOnline } from '../../hooks/usePayments.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { buttonClass } from '../ui/styles.js';

const MESSAGES = {
  failed: 'The payment did not go through. You can try again, or pay at the counter.',
  pending: 'You have not paid yet. You can pay now, or at the counter.',
  refunded: 'This order was already closed, so your payment is being refunded.',
};

/** The button and what came of it. Shown only where the server allows a payment. */
export function PayNow({ order, className = '' }) {
  const pay = usePayOnline(order);
  const message = pay.isError
    ? 'We could not confirm a payment. If money left your account, this page updates by itself.'
    : MESSAGES[pay.data];
  if (!order.canPayOnline && !message) return null;
  const again = order.paymentAttempt === 'failed';
  return (
    <div className={`grid gap-3 ${className}`}>
      {message && (
        <p role="status" className="rounded-tile bg-wait-soft p-4 text-wait">
          {message}
        </p>
      )}
      {order.canPayOnline && (
        <Button className="w-full" busy={pay.isPending} onClick={() => pay.mutate()}>
          {!pay.isPending && <CreditCard className="size-4" aria-hidden="true" />}
          {again ? 'Try payment again' : 'Pay now'}, {formatMoney(order.totalPricePaise)}
        </Button>
      )}
    </div>
  );
}

/** The payment part of the order page. */
export function PayOnline({ order }) {
  if (order.paymentStatus === 'paid' && order.paymentMethod === 'online') {
    return (
      <Card>
        <h2 className="flex items-center gap-2 text-title font-bold text-ink">
          <CircleCheck className="size-6 text-ready" aria-hidden="true" /> Payment received
        </h2>
        <p className="mt-1 text-muted">
          {formatMoney(order.totalPricePaise)} paid online on {formatDateTime(order.paidAt)}.
        </p>
        <Link to="/payments" className={buttonClass('secondary', 'mt-4')}>
          Payment history
        </Link>
      </Card>
    );
  }
  if (order.onlinePaymentOff) {
    return (
      <Card>
        <h2 className="mb-1 text-title font-bold text-ink">Payment</h2>
        <p className="text-muted">
          {formatMoney(order.totalPricePaise)} to pay at the counter. Online payment is not switched
          on yet.
        </p>
      </Card>
    );
  }
  if (order.canPayOnline) {
    return (
      <Card>
        <h2 className="mb-1 text-title font-bold text-ink">Pay online</h2>
        <p className="text-muted">By UPI, card or net banking. Or pay at the counter later.</p>
        <PayNow order={order} className="mt-4" />
      </Card>
    );
  }
  return <PayNow order={order} />;
}
