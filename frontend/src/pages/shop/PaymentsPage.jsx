import { useState } from 'react';
import { PaymentList, PaymentTotals } from '../../components/payments/PaymentHistory.jsx';
import { PAYMENT_OPTIONS } from '../../components/payments/labels.js';
import { Input, Select } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { useDebounced } from '../../hooks/useDebounced.js';
import { dayStart, daysAgo, today } from '../../utils/format.js';

const start = () => ({ q: '', status: '', from: daysAgo(29), to: today() });

export default function PaymentsPage() {
  const [filters, setFilters] = useState(start);
  const q = useDebounced(filters.q.trim());
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const { from, to, status } = filters;
  const period = { from: from && dayStart(from), to: to && dayStart(to, 1) };
  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="Online payments for your shop. Money taken at the counter is not in this list."
      />
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="mb-6 grid items-end gap-3 sm:grid-cols-2"
      >
        <Input label="From" type="date" value={from} max={to} onChange={set('from')} />
        <Input label="To" type="date" value={to} min={from} onChange={set('to')} />
      </form>
      <PaymentTotals area="shop" period={period} />

      <h2 className="mt-12 mb-4 text-heading font-bold text-ink">Transactions</h2>
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="mb-6 grid items-end gap-3 sm:grid-cols-2"
      >
        <Input
          label="Token, student or transaction ID"
          type="search"
          maxLength={60}
          value={filters.q}
          onChange={set('q')}
        />
        <Select label="Status" value={status} onChange={set('status')} options={PAYMENT_OPTIONS} />
      </form>
      <PaymentList area="shop" filters={{ ...period, status, q }} />
    </>
  );
}
