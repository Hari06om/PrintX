import { formatMoney, plural } from '../../utils/format.js';
import { Card } from '../ui/Card.jsx';

/** An estimate and the sum behind it. The server counts again and its price is final. */
export function PriceSummary({ pageCount, counting, copies, unitPaise, estimatePaise }) {
  return (
    <Card aria-live="polite">
      <h2 className="mb-2 text-title font-bold text-ink">Price</h2>
      {estimatePaise === null ? (
        <p className="text-muted">
          {counting
            ? 'Counting pages'
            : `Choose a file to see the price. ${formatMoney(unitPaise)} per page.`}
        </p>
      ) : (
        <div className="flex items-baseline justify-between gap-4 tabular-nums">
          <p>
            {plural(pageCount, 'page')} × {copies} × {formatMoney(unitPaise)}
          </p>
          <p className="text-4xl leading-none font-bold text-ink">{formatMoney(estimatePaise)}</p>
        </div>
      )}
      <p className="mt-2 text-sm text-muted">
        You pay after ordering: at the counter, or online if your order page offers it.
      </p>
    </Card>
  );
}
