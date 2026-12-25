import { useCallback, useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router';
import { LiveBadge } from '../../components/layout/LiveBadge.jsx';
import { OrderPanel } from '../../components/shop/OrderPanel.jsx';
import { QueueTable } from '../../components/shop/QueueTable.jsx';
import { shopState } from '../../components/shop/shopState.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { EmptyState, ErrorState, LoadMore, SkeletonList } from '../../components/ui/States.jsx';
import { useOwnShop, useShopOrders } from '../../hooks/useShopQueue.js';
import { dayStart, today } from '../../utils/format.js';
import { ENDED } from '../../utils/statusMeta.js';

const TABS = [
  { id: 'waiting', label: 'Waiting', status: 'pending,printing' },
  { id: 'ready', label: 'Ready', status: 'ready' },
  { id: 'finished', label: 'Finished today', status: ENDED.join(',') },
];
const EMPTY = {
  waiting: 'No one is waiting. New orders appear here.',
  ready: 'No printouts are waiting to be collected.',
  finished: 'No finished orders match.',
};
const startSearch = () => ({ q: '', from: today(), to: today() });

export default function QueuePage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('tab')) ?? TABS[0];
  const selectedId = params.get('order');
  const [search, setSearch] = useState(startSearch);
  const q = useDeferredValue(search.q.trim());

  const setParam = useCallback(
    (key, value) =>
      setParams(
        (prev) => {
          if (value) prev.set(key, value);
          else prev.delete(key);
          return prev;
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  );
  const closePanel = useCallback(() => setParam('order', null), [setParam]);

  const finished = tab.id === 'finished';
  const filters = finished
    ? {
        status: tab.status,
        q,
        from: search.from && dayStart(search.from),
        to: search.to && dayStart(search.to, 1),
      }
    : { status: tab.status };
  const orders = useShopOrders(filters);
  const { data: shop } = useOwnShop();
  const state = shop && shopState(shop);

  return (
    <>
      <PageHeader title={shop?.name ?? 'Queue'}>
        <div className="flex gap-2">
          <span className="hidden sm:block">
            <LiveBadge />
          </span>
          {state && (
            <Badge icon={state.icon} className={state.className}>
              {state.label}
            </Badge>
          )}
        </div>
      </PageHeader>
      <Counters counts={orders.data?.counts} limit={shop?.maxWaitingOrders} />

      <div role="group" aria-label="Show orders" className="mb-4 flex border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === tab.id}
            onClick={() => setParam('tab', t.id === 'waiting' ? null : t.id)}
            className="-mb-px min-h-11 border-b-3 border-transparent px-4 font-semibold text-muted hover:text-link aria-pressed:border-brand aria-pressed:text-link"
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          {finished && <SearchBar search={search} onChange={setSearch} />}
          {orders.data?.orders.length > 0 && (
            <QueueTable
              orders={orders.data.orders}
              selectedId={selectedId}
              onSelect={(id) => setParam('order', id)}
              finished={finished}
            />
          )}
          {orders.data?.orders.length === 0 && <EmptyState message={EMPTY[tab.id]} />}
          {!orders.data && orders.error && (
            <ErrorState error={orders.error} onRetry={orders.refetch} />
          )}
          {!orders.data && !orders.error && (
            <SkeletonList count={5} className="h-14" label="Loading orders" />
          )}
          <LoadMore query={orders} />
        </div>
        {selectedId && <OrderPanel key={selectedId} orderId={selectedId} onClose={closePanel} />}
      </div>
    </>
  );
}

function Counters({ counts, limit }) {
  const items = [
    { value: counts?.waiting, label: `of ${limit ?? '–'} waiting` },
    { value: counts?.printing, label: 'printing' },
    { value: counts?.ready, label: 'ready to collect' },
  ];
  return (
    <ul className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
      {items.map(({ value, label }) => (
        <Card as="li" key={label} className="!p-3 sm:!p-4">
          <span className="text-[32px] leading-10 font-bold text-ink tabular-nums">
            {value ?? '–'}
          </span>{' '}
          <span className="max-sm:block max-sm:text-sm">{label}</span>
        </Card>
      ))}
    </ul>
  );
}

/** "Finished today" opens on today; wider dates turn it into the old-order search. */
function SearchBar({ search, onChange }) {
  const set = (key) => (e) => onChange((s) => ({ ...s, [key]: e.target.value }));
  return (
    <form
      role="search"
      onSubmit={(e) => e.preventDefault()}
      className="mb-4 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_auto_auto_auto]"
    >
      <Input
        label="Token or student"
        type="search"
        maxLength={60}
        value={search.q}
        onChange={set('q')}
      />
      <Input label="From" type="date" value={search.from} max={search.to} onChange={set('from')} />
      <Input label="To" type="date" value={search.to} min={search.from} onChange={set('to')} />
      <Button variant="secondary" onClick={() => onChange(startSearch())}>
        Back to today
      </Button>
    </form>
  );
}
