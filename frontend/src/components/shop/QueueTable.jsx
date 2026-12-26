import { Fragment } from 'react';
import { colorLabel, formatDateTime, formatMoney } from '../../utils/format.js';
import { ENDED } from '../../utils/statusMeta.js';
import { FileButtons } from '../orders/FileButtons.jsx';
import { StatusBadge } from '../ui/Badge.jsx';
import { NextStep } from './NextStep.jsx';

const cell = 'px-3 py-2 first:pl-7.5 last:pr-5';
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
      className={`min-h-11 rounded-control px-2 text-left font-serif text-ink tabular-nums underline decoration-1 underline-offset-4 hover:decoration-2 ${className}`}
    >
      {order.tokenNumber}
    </button>
  );
  return (
    <>
      <div className="hidden overflow-clip rounded-card panel md:block">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-done-soft text-left text-xs text-ink">
            <tr>
              {['Token', 'Status', 'Student', 'Pages', 'Colour', 'Price'].map((h) => (
                <th
                  key={h}
                  scope="col"
                  className={`${cell} font-medium ${h === 'Colour' ? 'hidden xl:table-cell' : ''}`}
                >
                  {h}
                </th>
              ))}
              <th scope="col" className={`${cell} font-medium`}>
                {finished ? 'Finished' : 'Next step'}
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <Fragment key={o.id}>
                <tr
                  className={`h-16 border-t border-line ${o.id === selectedId ? 'bg-brand-soft' : ''}`}
                >
                  <td className={cell}>{open(o, 'text-title -ml-2')}</td>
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
                      <NextStep order={o} className="!min-h-11 !px-4 !text-sm whitespace-nowrap" />
                    )}
                  </td>
                </tr>
                {!ENDED.includes(o.status) && (
                  <tr className={o.id === selectedId ? 'bg-brand-soft' : ''}>
                    <td colSpan={7} className="pr-5 pb-4 pl-7.5">
                      <div className="flex items-center justify-between gap-4">
                        <span className="min-w-0 wrap-anywhere text-muted">{o.fileName}</span>
                        <FileButtons order={o} className="shrink-0" />
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:hidden">
        {orders.map((o) => (
          <li key={o.id} className="rounded-card panel p-5">
            <div className="flex items-center justify-between gap-2">
              {open(o, 'text-display leading-none -ml-2')}
              <StatusBadge status={o.status} />
            </div>
            <p className="truncate font-medium text-ink">{o.studentName}</p>
            <p className="text-sm text-muted tabular-nums">
              {pages(o)} pages · {colour(o)} · {formatMoney(o.totalPricePaise)}
            </p>
            {finished ? (
              <p className="text-sm text-muted">{formatDateTime(o.endedAt)}</p>
            ) : (
              <NextStep order={o} className="mt-3 w-full" />
            )}
            <FileButtons order={o} className="mt-2" />
          </li>
        ))}
      </ul>
    </>
  );
}
