import { formatDateTime } from '../../utils/format.js';
import { ENDED, statusMeta } from '../../utils/statusMeta.js';

const STEPS = ['pending', 'printing', 'ready', 'collected'];

/** Steps already done show their time. An order that ended early shows only what happened. */
export function StatusTimeline({ status, history }) {
  const endedEarly = ENDED.includes(status) && status !== 'collected';
  const upcoming = endedEarly ? [] : STEPS.slice(STEPS.indexOf(status) + 1);
  const rows = [...history, ...upcoming.map((s) => ({ status: s }))];
  return (
    <ol className="grid">
      {rows.map(({ status: s, at }, i) => {
        const { label, icon: Icon, className } = statusMeta[s];
        const current = i === history.length - 1;
        return (
          <li
            key={s}
            aria-current={current ? 'step' : undefined}
            className="relative flex min-h-12 gap-3 pb-3 last:min-h-0 last:pb-0 not-last:before:absolute not-last:before:top-8 not-last:before:bottom-0 not-last:before:left-[15px] not-last:before:w-0.5 not-last:before:bg-line"
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full ${
                at ? className : 'border-2 border-line text-muted'
              }`}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="flex flex-1 flex-wrap justify-between gap-x-4 pt-1">
              <span className={current ? 'font-bold text-ink' : at ? '' : 'text-muted'}>
                {label}
                {!at && <span className="sr-only"> (not yet)</span>}
              </span>
              {at && <time className="text-sm text-muted tabular-nums">{formatDateTime(at)}</time>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
