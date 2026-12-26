import { useState } from 'react';
import { useDecideRequest, useShopRequests } from '../../hooks/useAdmin.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';
import { notifyError, notifySuccess } from '../../utils/notify.js';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { ConfirmModal } from '../ui/Modal.jsx';
import { ErrorState } from '../ui/States.jsx';

/** Shops that asked to join. Hidden while nobody is waiting. */
export function ShopRequests() {
  const { data: requests, error, refetch } = useShopRequests();
  const [open, setOpen] = useState(null); // { request, decision }
  if (!requests && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!requests?.length && !open) return null;
  return (
    <section className="mb-16">
      <h2 className="text-heading font-bold text-ink">Waiting for approval ({requests.length})</h2>
      <p className="mb-4 text-muted">These people want to run a shop on PrintX.</p>
      <ul className="grid gap-5 lg:grid-cols-2">
        {requests.map((request) => (
          <Card as="li" key={request.id} className="flex flex-col gap-4">
            <div>
              <h3 className="text-title font-bold break-words text-ink">{request.shopName}</h3>
              <p className="text-sm break-words text-muted">{request.location}</p>
            </div>
            <div className="text-sm">
              <p className="break-words">
                {request.name} · {request.email}
              </p>
              <p className="tabular-nums">
                {formatMoney(request.pricing.bwPerPagePaise)} B/W ·{' '}
                {formatMoney(request.pricing.colorPerPagePaise)} colour
              </p>
              <p className="text-muted">Sent {formatDateTime(request.createdAt)}</p>
            </div>
            <div className="mt-auto grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                aria-label={`Decline ${request.shopName}`}
                onClick={() => setOpen({ request, decision: 'decline' })}
              >
                Decline
              </Button>
              <Button
                aria-label={`Approve ${request.shopName}`}
                onClick={() => setOpen({ request, decision: 'approve' })}
              >
                Approve
              </Button>
            </div>
          </Card>
        ))}
      </ul>
      {open && <DecisionModal {...open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function DecisionModal({ request, decision, onClose }) {
  const decide = useDecideRequest();
  const approve = decision === 'approve';
  const confirm = () =>
    decide.mutate(
      { id: request.id, decision },
      {
        onSuccess: () =>
          notifySuccess(`${request.shopName} was ${approve ? 'approved' : 'declined'}.`),
        onError: notifyError,
        onSettled: onClose,
      },
    );
  return (
    <ConfirmModal
      title={`${approve ? 'Approve' : 'Decline'} ${request.shopName}?`}
      confirmLabel={approve ? 'Approve shop' : 'Decline shop'}
      confirmVariant={approve ? 'primary' : 'danger'}
      cancelLabel="Go back"
      busy={decide.isPending}
      onClose={onClose}
      onConfirm={confirm}
    >
      {approve
        ? `${request.name} can then log in and receive student files. PrintX has not checked their email, so approve only a shop you know. It starts closed until they open it.`
        : `${request.name} sees this at the next login and may send a new request.`}
    </ConfirmModal>
  );
}
