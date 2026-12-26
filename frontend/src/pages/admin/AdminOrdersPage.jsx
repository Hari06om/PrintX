import { useState } from 'react';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { EmptyState, ErrorState, LoadMore, SkeletonList } from '../../components/ui/States.jsx';
import { useDebounced } from '../../hooks/useDebounced.js';
import { useAdminOrders, useAdminShops, useOrderSummary } from '../../hooks/useAdmin.js';
import {
  colorLabel,
  dayStart,
  daysAgo,
  formatDateTime,
  formatMoney,
  sidesLabel,
  today,
} from '../../utils/format.js';
import { paymentLabel, statusMeta } from '../../utils/statusMeta.js';

const STATUSES = [
  ['', 'All statuses'],
  ...Object.entries(statusMeta).map(([status, { label }]) => [status, label]),
];
const PAYMENTS = [
  ['', 'All payments'],
  ['paid', 'Paid'],
  ['unpaid', 'Not recorded'],
];
const start = () => ({
  q: '',
  from: daysAgo(29),
  to: today(),
  shopId: '',
  status: '',
  payment: '',
});

/** Orders and money only. Files and their names never reach the admin. */
export default function AdminOrdersPage() {
  const [filters, setFilters] = useState(start);
  const q = useDebounced(filters.q.trim());
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const { from, to, shopId, status, payment } = filters;
  const period = { from: from && dayStart(from), to: to && dayStart(to, 1), shopId };
  const orders = useAdminOrders({ ...period, status, payment, q });
  const { data: shops = [] } = useAdminShops();
  return (
    <>
      <PageHeader title="Orders" subtitle="Orders and payments of every shop, without the files." />
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="mb-6 grid items-end gap-3 sm:grid-cols-3"
      >
        <Input label="From" type="date" value={from} max={to} onChange={set('from')} />
        <Input label="To" type="date" value={to} min={from} onChange={set('to')} />
        <Select
          label="Shop"
          value={shopId}
          onChange={set('shopId')}
          options={[['', 'All shops'], ...shops.map((shop) => [shop.id, shop.name])]}
        />
      </form>
      <Totals period={period} />

      <h2 className="mt-12 mb-4 text-heading font-bold text-ink">Order list</h2>
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="mb-6 grid items-end gap-3 sm:grid-cols-3"
      >
        <Input
          label="Token or student"
          type="search"
          maxLength={60}
          value={filters.q}
          onChange={set('q')}
        />
        <Select label="Status" value={status} onChange={set('status')} options={STATUSES} />
        <Select label="Payment" value={payment} onChange={set('payment')} options={PAYMENTS} />
      </form>
      {orders.data?.length > 0 && (
        <ul className="grid grid-cols-1 gap-3">
          {orders.data.map((order) => (
            <OrderRow key={order.id} order={order} />
          ))}
        </ul>
      )}
      {orders.data?.length === 0 && <EmptyState message="No orders match." />}
      {!orders.data && orders.error && <ErrorState error={orders.error} onRetry={orders.refetch} />}
      {!orders.data && !orders.error && <SkeletonList count={5} label="Loading orders" />}
      <LoadMore query={orders} />
    </>
  );
}

function Totals({ period }) {
  const { data: summary, error, refetch } = useOrderSummary(period);
  if (!summary && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!summary) return <SkeletonList count={1} className="h-40" label="Loading totals" />;
  return (
    <Card className="grid gap-6">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Total label="Orders placed" value={summary.orders} />
        <Total label="Collected" value={summary.collected} />
        <Total label="Paid at the counter" value={formatMoney(summary.paidPaise)} />
        <Total
          label="Collected, payment not recorded"
          value={formatMoney(summary.unrecordedPaise)}
        />
      </dl>
      {summary.shops.length > 1 && (
        <table className="w-full text-left tabular-nums">
          <thead>
            <tr className="border-b border-line text-sm text-muted">
              <th className="py-2 font-medium">Shop</th>
              <th className="py-2 text-right font-medium">Orders</th>
              <th className="py-2 text-right font-medium">Paid</th>
            </tr>
          </thead>
          <tbody>
            {summary.shops.map((shop) => (
              <tr key={shop.id} className="border-b border-line last:border-0">
                <td className="py-2 wrap-anywhere">{shop.name}</td>
                <td className="py-2 text-right">{shop.orders}</td>
                <td className="py-2 text-right">{formatMoney(shop.paidPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function Total({ label, value }) {
  return (
    <div className="flex flex-col justify-between">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-serif text-section leading-tight text-ink tabular-nums">{value}</dd>
    </div>
  );
}

function OrderRow({ order }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-card panel p-5">
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere text-ink">
          Token {order.tokenNumber} · {order.studentName ?? 'Deleted account'}
        </p>
        <p className="text-sm wrap-anywhere text-muted">
          {order.shop.name} · {formatDateTime(order.createdAt)}
          {order.endedAt && ` · Finished ${formatDateTime(order.endedAt)}`}
        </p>
        <p className="text-sm text-muted tabular-nums">
          {order.pageCount} × {order.copies} pages · {colorLabel(order.options.colorMode)},{' '}
          {sidesLabel(order.options.sides)}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1 max-sm:w-full max-sm:flex-row max-sm:flex-wrap max-sm:items-center max-sm:justify-between">
        <StatusBadge status={order.status} />
        <p className="font-medium text-ink tabular-nums">{formatMoney(order.totalPricePaise)}</p>
        <p className="text-sm text-muted">
          {paymentLabel(order, formatDateTime)}
          {order.expired && ' · Closed automatically'}
        </p>
      </div>
    </li>
  );
}
