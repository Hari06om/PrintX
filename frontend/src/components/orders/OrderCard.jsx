import { Link } from 'react-router';
import { colorLabel, formatDateTime, formatMoney, sidesLabel } from '../../utils/format.js';
import { StatusBadge } from '../ui/Badge.jsx';
import { OrderPaymentBadge } from '../payments/PaymentBadge.jsx';
import { PayNow } from '../payments/PayOnline.jsx';
import { FileButtons } from './FileButtons.jsx';

export function OrderCard({ order }) {
  // The buttons sit beside the link, not in it: a button inside a link would open both.
  return (
    <div className="rounded-card panel">
      <Link
        to={`/orders/${order.id}`}
        className="flex items-center gap-x-4 gap-y-3 rounded-card p-5 transition-colors hover:bg-brand-soft max-sm:flex-wrap sm:p-7.5"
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
          <span className="block text-sm text-muted tabular-nums">
            {order.pageCount} × {order.copies} pages · {colorLabel(order.options.colorMode)},{' '}
            {sidesLabel(order.options.sides)}
          </span>
          <span className="block text-sm text-muted">
            {formatDateTime(order.createdAt)}
            {order.paidAt && ` · Paid ${formatDateTime(order.paidAt)}`}
          </span>
        </span>
        <span className="flex items-center justify-between gap-2 max-sm:w-full max-sm:border-t max-sm:border-line max-sm:pt-3 sm:flex-col sm:items-end">
          <span className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
            <StatusBadge status={order.status} />
            <OrderPaymentBadge order={order} />
          </span>
          <span className="font-medium text-ink tabular-nums">
            {formatMoney(order.totalPricePaise)}
          </span>
        </span>
      </Link>
      <PayNow order={order} className="px-5 pb-3 sm:px-7.5" />
      <FileButtons
        order={order}
        className="px-5 pb-5 sm:justify-end sm:px-7.5 sm:pb-7.5 sm:*:flex-none"
      />
    </div>
  );
}
