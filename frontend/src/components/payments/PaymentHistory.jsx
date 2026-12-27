import { useState } from 'react';
import { Link } from 'react-router';
import { usePayments, usePaymentSummary } from '../../hooks/usePayments.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { DetailList } from '../ui/DetailList.jsx';
import { Modal, ModalActions } from '../ui/Modal.jsx';
import { EmptyState, ErrorState, LoadMore, SkeletonList } from '../ui/States.jsx';
import { buttonClass } from '../ui/styles.js';
import { Total } from '../ui/Total.jsx';
import { PaymentBadge } from './PaymentBadge.jsx';

const METHODS = { upi: 'UPI', card: 'Card', netbanking: 'Net banking', wallet: 'Wallet' };
const MY_REFUNDS = {
  pending: 'On its way',
  processed: 'Sent back the way you paid',
  failed: 'Delayed. Ask at the shop.',
};
const REFUNDS = {
  pending: 'Refund on its way',
  processed: 'Refunded to the student',
  failed: 'Refund failed. Send it from the Razorpay dashboard.',
};

/** The totals and the list, for one shop or for all of them. */
export function PaymentTotals({ area, period }) {
  const { data: summary, error, refetch } = usePaymentSummary(area, period);
  if (!summary && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!summary) return <SkeletonList count={1} className="h-40" label="Loading totals" />;
  return (
    <Card>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Total
          label={area === 'student' ? 'Total paid online' : 'Received online'}
          value={formatMoney(summary.receivedPaise)}
        />
        <Total label="Successful" value={summary.successful} />
        <Total label="Pending" value={summary.pending} />
        <Total label="Failed" value={summary.failed} />
        <Total label="Refunded" value={summary.refunded} />
        <Total label="Amount refunded" value={formatMoney(summary.refundedPaise)} />
      </dl>
    </Card>
  );
}

/** `onStudent` lets the admin see every payment of one student. */
export function PaymentList({ area, filters, onStudent }) {
  const payments = usePayments(area, filters);
  const [open, setOpen] = useState(null);
  return (
    <>
      {payments.data?.length > 0 && (
        <ul className="grid grid-cols-1 gap-3">
          {payments.data.map((payment) => (
            <PaymentRow
              key={payment.id}
              payment={payment}
              area={area}
              onOpen={() => setOpen(payment)}
            />
          ))}
        </ul>
      )}
      {payments.data?.length === 0 && <EmptyState message="No online payments match." />}
      {!payments.data && payments.error && (
        <ErrorState error={payments.error} onRetry={payments.refetch} />
      )}
      {!payments.data && !payments.error && <SkeletonList count={5} label="Loading payments" />}
      <LoadMore query={payments} />
      {open && (
        <PaymentDetails
          payment={open}
          area={area}
          onStudent={onStudent}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function PaymentRow({ payment, area, onOpen }) {
  const shop = payment.shop?.name ?? 'Deleted shop';
  const student = payment.studentName ?? 'Deleted account';
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-card panel p-5">
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere text-ink">
          Token {payment.tokenNumber} · {area === 'student' ? shop : student}
        </p>
        <p className="text-sm wrap-anywhere text-muted">
          {area === 'admin' && `${shop} · `}
          {formatDateTime(payment.transactionDate)}
        </p>
        <p className="text-sm wrap-anywhere text-muted">
          {payment.transactionId ?? 'No transaction yet'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3 max-sm:w-full max-sm:justify-between">
        <PaymentBadge status={payment.status} />
        <p className="font-medium text-ink tabular-nums">{formatMoney(payment.amountPaise)}</p>
        <Button
          variant="secondary"
          aria-label={`Details of the payment for token ${payment.tokenNumber}`}
          onClick={onOpen}
        >
          Details
        </Button>
      </div>
    </li>
  );
}

function PaymentDetails({ payment, area, onStudent, onClose }) {
  return (
    <Modal title={`Payment for token ${payment.tokenNumber}`} onClose={onClose}>
      <div className="mb-4">
        <PaymentBadge status={payment.status} />
      </div>
      <DetailList
        rows={[
          ['Amount', formatMoney(payment.amountPaise)],
          ['Student', area === 'student' ? undefined : (payment.studentName ?? 'Deleted account')],
          ['Shop', area === 'shop' ? undefined : payment.shop?.name],
          ['Shopkeeper', payment.shopkeepers?.join(', ')],
          ['Method', METHODS[payment.method] ?? payment.method],
          ['Transaction ID', payment.transactionId],
          ['Razorpay order', payment.razorpayOrderId],
          ['Date', formatDateTime(payment.transactionDate)],
          ['Confirmed', payment.verifiedAt && formatDateTime(payment.verifiedAt)],
          ['Problem', payment.failure],
          ['Refund', (area === 'student' ? MY_REFUNDS : REFUNDS)[payment.refund?.status]],
          ['Mode', payment.testMode ? 'Test, no real money' : undefined],
        ]}
      />
      <ModalActions>
        {area === 'student' && (
          <Link to={`/orders/${payment.orderId}`} className={buttonClass('secondary')}>
            View order
          </Link>
        )}
        {onStudent && payment.studentId && (
          <Button
            variant="secondary"
            onClick={() => {
              onStudent({ id: payment.studentId, name: payment.studentName });
              onClose();
            }}
          >
            All of this student
          </Button>
        )}
        {area !== 'admin' && (
          <Link to={`/orders/${payment.orderId}/receipt`} className={buttonClass('secondary')}>
            View receipt
          </Link>
        )}
        <Button onClick={onClose}>Close</Button>
      </ModalActions>
    </Modal>
  );
}
