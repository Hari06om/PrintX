import { useEffect, useRef, useState } from 'react';
import { useUpdateStatus } from '../../hooks/useShopQueue.js';
import { colorLabel, formatMoney, plural, sidesLabel } from '../../utils/format.js';
import { notifyError, notifySuccess } from '../../utils/notify.js';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { DetailList } from '../ui/DetailList.jsx';

/** A scan only finds the order. The shopkeeper compares it with the paper, then confirms. */
export function ConfirmCollection({ order, onDone, onBack }) {
  const [paid, setPaid] = useState(false);
  const update = useUpdateStatus();
  const headingRef = useRef(null);
  useEffect(() => headingRef.current.focus(), []); // announces the order that was found
  const paidOnline = order.paymentStatus === 'paid';
  const amount = formatMoney(order.totalPricePaise);

  const confirm = () =>
    update.mutate(
      { id: order.id, status: 'collected', paymentReceived: paid && !paidOnline },
      {
        onSuccess: () => {
          notifySuccess(`Token ${order.tokenNumber} was handed over.`);
          onDone();
        },
        onError: (err) => {
          notifyError(err);
          if (err.status === 409) onBack();
        },
      },
    );

  return (
    <div className="grid grid-cols-1 gap-4">
      <div>
        <p className="text-sm text-muted">Token</p>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="font-serif text-token text-ink tabular-nums outline-none"
        >
          {order.tokenNumber}
        </h2>
      </div>
      <Card>
        <DetailList
          rows={[
            ['Student', order.studentName],
            ['File', order.fileName],
            [
              'Print',
              `${plural(order.pageCount, 'page')} × ${order.copies}, ${colorLabel(order.options.colorMode)}`,
            ],
            ['Sides', sidesLabel(order.options.sides)],
            ['Amount', amount],
          ]}
        />
      </Card>
      {paidOnline ? (
        <p className="rounded-card bg-ready-soft p-5 font-medium text-ready">
          Paid online. Take no money for this order.
        </p>
      ) : (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium text-ink">
          <input
            type="checkbox"
            className="check-round"
            checked={paid}
            onChange={(e) => setPaid(e.target.checked)}
          />
          {amount} received at the counter
        </label>
      )}
      <Button busy={update.isPending} onClick={confirm}>
        Confirm handover
      </Button>
      <Button variant="secondary" disabled={update.isPending} onClick={onBack}>
        Go back
      </Button>
    </div>
  );
}
