import { Link } from 'react-router';
import { formatDateTime, formatMoney } from '../../utils/format.js';
import { StatusBadge } from '../ui/Badge.jsx';

export function OrderCard({ order }) {
  return (
    <Link
      to={`/orders/${order.id}`}
      className="flex items-center gap-x-4 gap-y-3 rounded-card bg-surface p-5 transition-colors hover:bg-brand-soft max-sm:flex-wrap sm:p-7.5"
    >
      <span className="w-18 shrink-0">
        <span className="block text-xs text-muted">Token</span>
        <span className="block font-serif text-display leading-none text-ink tabular-nums">
          {order.tokenNumber}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-section font-bold text-ink">{order.shop.name}</span>
        <span className="block truncate text-sm">{order.fileName}</span>
        <span className="block text-sm text-muted">{formatDateTime(order.createdAt)}</span>
      </span>
      <span className="flex items-center justify-between gap-2 max-sm:w-full max-sm:border-t max-sm:border-line max-sm:pt-3 sm:flex-col sm:items-end">
        <StatusBadge status={order.status} />
        <span className="font-medium text-ink tabular-nums">
          {formatMoney(order.totalPricePaise)}
        </span>
      </span>
    </Link>
  );
}
