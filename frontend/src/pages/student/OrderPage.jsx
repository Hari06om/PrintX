import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { CollectionQr } from '../../components/orders/CollectionQr.jsx';
import { FileButtons } from '../../components/orders/FileButtons.jsx';
import { StatusTimeline } from '../../components/orders/StatusTimeline.jsx';
import { OrderPaymentBadge } from '../../components/payments/PaymentBadge.jsx';
import { PayOnline } from '../../components/payments/PayOnline.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DetailList } from '../../components/ui/DetailList.jsx';
import { ConfirmModal } from '../../components/ui/Modal.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { ErrorState, SkeletonList } from '../../components/ui/States.jsx';
import { buttonClass } from '../../components/ui/styles.js';
import { useCancelOrder, useOrder } from '../../hooks/useOrders.js';
import {
  colorLabel,
  formatDateTime,
  formatMoney,
  formatOrdinal,
  plural,
  sidesLabel,
} from '../../utils/format.js';
import { notifyError, notifySuccess } from '../../utils/notify.js';
import { ENDED, paymentLabel } from '../../utils/statusMeta.js';

export function OrderPage() {
  const { id } = useParams();
  const { data: order, error, refetch } = useOrder(id);
  let content;
  if (order) content = <OrderDetails order={order} />;
  else if (error?.status === 404) {
    content = <ErrorState error={{ message: 'We could not find this order.' }} />;
  } else if (error) content = <ErrorState error={error} onRetry={refetch} />;
  else content = <SkeletonList label="Loading the order" className="h-32" />;
  return (
    <div className="mx-auto max-w-[560px]">
      <PageHeader title={order ? `Order ${order.tokenNumber}` : 'Order'} />
      {content}
    </div>
  );
}

function OrderDetails({ order }) {
  const estimate = useLocation().state?.estimatePaise;
  const priceChanged = Boolean(estimate) && estimate !== order.totalPricePaise;
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex items-start justify-between gap-4" aria-live="polite">
        <div>
          <p className="text-muted">Your token</p>
          <p className="font-serif text-token text-ink tabular-nums">{order.tokenNumber}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusBadge status={order.status} forStudent />
          <OrderPaymentBadge order={order} />
        </div>
      </div>

      <PayOnline order={order} />
      {priceChanged && (
        <p role="status" className="rounded-card bg-wait-soft p-5 text-wait">
          The final price is {formatMoney(order.totalPricePaise)}, not the estimated{' '}
          {formatMoney(estimate)}, because the shop&apos;s count or rate was different.
        </p>
      )}
      {order.queuePosition && (
        <Card>
          <p className="text-title font-bold text-ink">
            You are {formatOrdinal(order.queuePosition)} in the queue
          </p>
          <p className="text-muted">
            About {order.estimatedWaitMinutes} min. This updates by itself.
          </p>
        </Card>
      )}
      {order.collectionCode && (
        <CollectionQr code={order.collectionCode} shopName={order.shop.name} />
      )}
      {order.expired && (
        <Card>
          <p className="font-medium text-ink">This order was closed automatically</p>
          <p className="text-muted">
            Nothing happened with it for several days. Its file is deleted.
          </p>
        </Card>
      )}
      {order.status === 'rejected' && (
        <div className="rounded-card bg-danger-soft p-5 text-danger">
          <p className="font-medium">The shop could not print this order</p>
          <p className="mt-1 wrap-anywhere">{order.rejectionReason}</p>
          <Link to={`/shops/${order.shopId}/order`} className={buttonClass('secondary', 'mt-3')}>
            Order again
          </Link>
        </div>
      )}

      <Card>
        <StatusTimeline status={order.status} history={order.statusHistory} />
      </Card>
      <Card>
        <h2 className="mb-3 text-title font-bold text-ink">Print details</h2>
        <DetailList
          rows={[
            ['Shop', order.shop.name],
            ['Location', order.shop.location],
            ['File', order.fileName],
            ['Pages × copies', `${order.pageCount} × ${order.copies}`],
            ['Print', `${colorLabel(order.options.colorMode)}, ${sidesLabel(order.options.sides)}`],
            ['Price', formatMoney(order.totalPricePaise)],
            ['Payment', paymentLabel(order, formatDateTime)],
          ]}
        />
      </Card>
      <FileButtons order={order} />
      {ENDED.includes(order.status) && (
        <p className="text-sm text-muted">The file was deleted when this order ended.</p>
      )}
      <Link to={`/orders/${order.id}/receipt`} className={buttonClass('secondary')}>
        View receipt
      </Link>
      {order.status === 'pending' && <CancelOrder order={order} />}
    </div>
  );
}

function CancelOrder({ order }) {
  const [asking, setAsking] = useState(false);
  const cancel = useCancelOrder(order.id);
  return (
    <>
      <Button variant="danger" onClick={() => setAsking(true)}>
        Cancel order
      </Button>
      {asking && (
        <ConfirmModal
          title="Cancel this order?"
          confirmLabel="Cancel order"
          cancelLabel="Keep order"
          busy={cancel.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() =>
            cancel.mutate(undefined, {
              onSuccess: () => notifySuccess('Order cancelled. The file was deleted.'),
              onError: notifyError,
              onSettled: () => setAsking(false),
            })
          }
        >
          You lose your place in the queue, and the {plural(order.pageCount, 'page')} you uploaded
          will be deleted.{order.paymentStatus === 'paid' && ' Your online payment is refunded.'}
        </ConfirmModal>
      )}
    </>
  );
}
