import { ExternalLink, ReceiptText, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useOrder } from '../../hooks/useOrders.js';
import { useOpenFile, useUpdateStatus } from '../../hooks/useShopQueue.js';
import { colorLabel, formatMoney, plural, sidesLabel } from '../../utils/format.js';
import { notifyError } from '../../utils/notify.js';
import { ENDED } from '../../utils/statusMeta.js';
import { StatusTimeline } from '../orders/StatusTimeline.jsx';
import { StatusBadge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { DetailList } from '../ui/DetailList.jsx';
import { ConfirmModal } from '../ui/Modal.jsx';
import { ErrorState, SkeletonList } from '../ui/States.jsx';
import { buttonClass } from '../ui/styles.js';
import { NextStep } from './NextStep.jsx';
import { RejectModal } from './RejectModal.jsx';

/** Beside the table on desktop, slides over on tablets, fills the screen on phones. */
export function OrderPanel({ orderId, onClose }) {
  const { data: order, error, refetch } = useOrder(orderId);
  const closeRef = useRef(null);

  // Keyboard users land in the panel, and return to the row when it closes.
  useEffect(() => {
    const before = document.activeElement;
    closeRef.current.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    const escape = (e) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [onClose]);

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        aria-hidden="true"
        onClick={onClose}
      />
      <section
        aria-label="Order details"
        className="fixed inset-y-0 right-0 z-30 w-full overflow-y-auto panel p-5 sm:w-[420px] sm:rounded-l-card sm:p-7.5 lg:sticky lg:top-8 lg:z-0 lg:max-h-[calc(100dvh-64px)] lg:w-[360px] lg:shrink-0 lg:self-start lg:rounded-card"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close order details"
          className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-ink hover:bg-brand-soft"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        {order && <PanelBody order={order} />}
        {!order && error && <ErrorState error={error} onRetry={refetch} />}
        {!order && !error && <SkeletonList count={3} className="h-20" />}
      </section>
    </>
  );
}

function PanelBody({ order }) {
  const [modal, setModal] = useState(null);
  const openFile = useOpenFile();
  const update = useUpdateStatus();
  const ended = ENDED.includes(order.status);
  const canReject = ['pending', 'printing'].includes(order.status);

  return (
    <div className="grid grid-cols-1 gap-6">
      <div>
        <p className="text-sm text-muted">Token</p>
        <h2 className="mb-2 font-serif text-token text-ink tabular-nums">{order.tokenNumber}</h2>
        <StatusBadge status={order.status} />
      </div>
      <DetailList
        rows={[
          ['Student', order.studentName],
          ['File', order.fileName],
          ['Print', `${plural(order.pageCount, 'page')} × ${order.copies}`],
          ['Colour', colorLabel(order.options.colorMode)],
          ['Sides', sidesLabel(order.options.sides)],
          ['Amount', formatMoney(order.totalPricePaise)],
          ['Payment', order.paymentStatus === 'paid' ? 'Paid at counter' : 'Not recorded'],
          ['Reason', order.expired ? 'Closed automatically' : order.rejectionReason],
        ]}
      />
      <div className="grid gap-2">
        <NextStep order={order} />
        {ended ? (
          <p className="text-sm text-muted">The file was deleted when this order ended.</p>
        ) : (
          <Button
            variant="secondary"
            busy={openFile.isPending}
            onClick={() => openFile.mutate(order.id, { onError: notifyError })}
          >
            <ExternalLink className="size-4" aria-hidden="true" /> Open{' '}
            {/\.pdf$/i.test(order.fileName) ? 'PDF' : 'photo'}
          </Button>
        )}
        <Link to={`/orders/${order.id}/receipt`} className={buttonClass('secondary')}>
          <ReceiptText className="size-4" aria-hidden="true" /> View receipt
        </Link>
        {canReject && (
          <Button variant="danger" onClick={() => setModal('reject')}>
            Reject
          </Button>
        )}
        {order.status === 'ready' && (
          <Button variant="danger" onClick={() => setModal('not_collected')}>
            Not collected
          </Button>
        )}
      </div>
      <StatusTimeline status={order.status} history={order.statusHistory} />
      {modal === 'reject' && <RejectModal order={order} onClose={() => setModal(null)} />}
      {modal === 'not_collected' && (
        <ConfirmModal
          title={`Close token ${order.tokenNumber} as not collected?`}
          confirmLabel="Not collected"
          cancelLabel="Go back"
          busy={update.isPending}
          onClose={() => setModal(null)}
          onConfirm={() =>
            update.mutate(
              { id: order.id, status: 'not_collected' },
              { onError: notifyError, onSettled: () => setModal(null) },
            )
          }
        >
          The student did not come for this printout. The file is deleted and this cannot be undone.
        </ConfirmModal>
      )}
    </div>
  );
}
