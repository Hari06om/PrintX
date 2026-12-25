import { MapPin } from 'lucide-react';
import { Link } from 'react-router';
import { formatMoney } from '../../utils/format.js';
import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';
import { buttonClass } from '../ui/styles.js';
import { shopState } from './shopState.js';

/** A full or closed shop stays visible and says why it cannot be chosen. */
export function ShopCard({ shop }) {
  const state = shopState(shop);
  return (
    <Card as="li" className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-section font-semibold text-ink">{shop.name}</h2>
          <p className="flex items-center gap-1 text-sm text-muted">
            <MapPin className="size-4 shrink-0" aria-hidden="true" /> {shop.location}
          </p>
        </div>
        <Badge icon={state.icon} className={state.className}>
          {state.label}
        </Badge>
      </div>
      <div className="mt-auto flex items-end justify-between gap-4">
        <div>
          <p>
            {/* The key restarts the highlight each time the count changes. */}
            <span
              key={shop.waitingCount}
              className="count-changed rounded-control text-[32px] leading-10 font-bold text-ink tabular-nums"
            >
              {shop.waitingCount}
            </span>{' '}
            waiting
          </p>
          <p className="text-sm text-muted">
            {shop.waitingCount === 0
              ? 'No wait right now'
              : `About ${shop.estimatedWaitMinutes} min`}
          </p>
        </div>
        <p className="text-right text-sm text-muted tabular-nums">
          {formatMoney(shop.pricing.bwPerPagePaise)} B/W
          <br />
          {shop.supports.color
            ? `${formatMoney(shop.pricing.colorPerPagePaise)} colour`
            : 'No colour'}
        </p>
      </div>
      {shop.accepting ? (
        <Link
          to={`/shops/${shop.id}/order`}
          aria-label={`Print here, ${shop.name}`}
          className={buttonClass('primary')}
        >
          Print here
        </Link>
      ) : (
        <p className="flex min-h-11 items-center justify-center rounded-control bg-done-soft px-4 font-semibold text-done">
          {state.reason}
        </p>
      )}
    </Card>
  );
}
