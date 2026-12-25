import { colorLabel, formatDateTime, formatMoney } from '../../utils/format.js';
import { StatusBadge } from '../ui/Badge.jsx';
import { NextStep } from './NextStep.jsx';

const cell = 'px-3 py-2';
const pages = (o) => `${o.pageCount} × ${o.copies}`;
const colour = (o) =>
  colorLabel(o.options.colorMode) + (o.options.sides === 'double' ? ', 2-sided' : '');

/** A table from 768 px; below that each row becomes a card. Nothing scrolls sideways. */
export function QueueTable({ orders, selectedId, onSelect, finished = false }) {
  const open = (order, className) => (
    <button
      type="button"
      onClick={() => onSelect(order.id)}
      aria-label={`Open token ${order.tokenNumber}`}
      className={`min-h-11 rounded-control px-2 text-left font-bold text-link tabular-nums hover:underline ${className}`}
    >
      {order.tokenNumber}
    </button>
  );
  return (
    <>
      <table className="hidden w-full rounded-card border border-line bg-surface text-sm md:table">
        <thead className="sticky top-0 z-10 bg-done-soft text-left text-ink">
          <tr>
            {['Token', 'Status', 'Student', 'Pages', 'Colour', 'Price'].map((h) => (
              <th
                key={h}
                scope="col"
                className={`${cell} font-semibold ${h === 'Colour' ? 'hidden xl:table-cell' : ''}`}
              >
                {h}
              </th>
            ))}
            <th scope="col" className={`${cell} font-semibold`}>
              {finished ? 'Finished' : 'Next step'}
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr
              key={o.id}
              className={`h-14 border-t border-line ${o.id === selectedId ? 'bg-brand-soft' : ''}`}
            >
              <td className={cell}>{open(o, 'text-base -ml-2')}</td>
              <td className={cell}>
                <StatusBadge status={o.status} />
              </td>
              <td className={`${cell} max-w-32 truncate`}>{o.studentName}</td>
              <td className={`${cell} whitespace-nowrap tabular-nums`}>{pages(o)}</td>
              <td className={`${cell} hidden xl:table-cell`}>{colour(o)}</td>
              <td className={`${cell} tabular-nums`}>{formatMoney(o.totalPricePaise)}</td>
              <td className={cell}>
                {finished ? (
                  formatDateTime(o.endedAt)
                ) : (
                  <NextStep order={o} className="!px-3 !text-sm whitespace-nowrap" />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="grid grid-cols-1 gap-3 md:hidden">
        {orders.map((o) => (
          <li key={o.id} className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              {open(o, 'text-title -ml-2')}
              <StatusBadge status={o.status} />
            </div>
            <p className="truncate font-semibold text-ink">{o.studentName}</p>
            <p className="text-sm text-muted tabular-nums">
              {pages(o)} pages · {colour(o)} · {formatMoney(o.totalPricePaise)}
            </p>
            {finished ? (
              <p className="text-sm text-muted">{formatDateTime(o.endedAt)}</p>
            ) : (
              <NextStep order={o} className="mt-3 w-full" />
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
