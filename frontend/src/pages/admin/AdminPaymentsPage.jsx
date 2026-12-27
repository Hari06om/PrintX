import { useState } from 'react';
import { PaymentList, PaymentTotals } from '../../components/payments/PaymentHistory.jsx';
import { PAYMENT_OPTIONS } from '../../components/payments/labels.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { useAdminShops } from '../../hooks/useAdmin.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { dayStart, daysAgo, today } from '../../utils/format.js';

const start = () => ({
  q: '',
  status: '',
  from: daysAgo(29),
  to: today(),
  shopId: '',
  shopkeeperId: '',
});

export default function AdminPaymentsPage() {
  const [filters, setFilters] = useState(start);
  const q = useDebounced(filters.q.trim());
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const [student, setStudent] = useState(null);
  const { data: shops = [] } = useAdminShops();
  const { from, to, shopId, shopkeeperId, status } = filters;
  const period = {
    from: from && dayStart(from),
    to: to && dayStart(to, 1),
    shopId,
    shopkeeperId,
    studentId: student?.id,
  };
  const shopkeepers = shops
    .filter((shop) => !shopId || shop.id === shopId)
    .flatMap((shop) => shop.shopkeepers.map(({ id, name }) => [id, `${name}, ${shop.name}`]));
  return (
    <>
      <PageHeader title="Payments" subtitle="Online payments of every shop." />
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="mb-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Input label="From" type="date" value={from} max={to} onChange={set('from')} />
        <Input label="To" type="date" value={to} min={from} onChange={set('to')} />
        <Select
          label="Shop"
          value={shopId}
          onChange={(e) => setFilters((f) => ({ ...f, shopId: e.target.value, shopkeeperId: '' }))}
          options={[['', 'All shops'], ...shops.map((shop) => [shop.id, shop.name])]}
        />
        <Select
          label="Shopkeeper"
          value={shopkeeperId}
          onChange={set('shopkeeperId')}
          options={[['', 'All shopkeepers'], ...shopkeepers]}
        />
      </form>
      {student && (
        <p className="mb-6 flex flex-wrap items-center gap-3">
          Only payments of <strong className="text-ink">{student.name ?? 'this student'}</strong>
          <Button variant="secondary" onClick={() => setStudent(null)}>
            Show all students
          </Button>
        </p>
      )}
      <PaymentTotals area="admin" period={period} />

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
      <PaymentList area="admin" filters={{ ...period, status, q }} onStudent={setStudent} />
    </>
  );
}
