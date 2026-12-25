import { Link } from 'react-router';
import { useUpdateStatus } from '../../hooks/useShopQueue.js';
import { notifyError } from '../../utils/notify.js';
import { Button } from '../ui/Button.jsx';
import { buttonClass } from '../ui/styles.js';

const NEXT = {
  pending: { status: 'printing', label: 'Start printing' },
  printing: { status: 'ready', label: 'Mark ready' },
};

/** The one obvious next step for an order. */
export function NextStep({ order, className = '' }) {
  const update = useUpdateStatus();
  if (order.status === 'ready') {
    return (
      <Link
        to={`/shop/collect?token=${order.tokenNumber}`}
        className={buttonClass('primary', className)}
      >
        Collect
      </Link>
    );
  }
  const next = NEXT[order.status];
  if (!next) return null;
  return (
    <Button
      className={className}
      busy={update.isPending}
      aria-label={`${next.label}, token ${order.tokenNumber}`}
      onClick={() => update.mutate({ id: order.id, status: next.status }, { onError: notifyError })}
    >
      {next.label}
    </Button>
  );
}
