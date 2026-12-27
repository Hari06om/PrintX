import { Link } from 'react-router';
import { OrderCard } from '../../components/orders/OrderCard.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { EmptyState, ErrorState, LoadMore, SkeletonList } from '../../components/ui/States.jsx';
import { buttonClass } from '../../components/ui/styles.js';
import { useMyOrders } from '../../hooks/useOrders.js';

const readyFirst = (a, b) => (b.status === 'ready') - (a.status === 'ready');

export function MyOrdersPage() {
  const active = useMyOrders('active');
  const past = useMyOrders('past');
  const seeShops = (
    <Link to="/shops" className={buttonClass('primary')}>
      See shops
    </Link>
  );
  const toPay = active.data?.filter((o) => o.canPayOnline) ?? [];
  const others = active.data?.filter((o) => !o.canPayOnline) ?? [];
  let content;
  if (active.data && past.data) {
    content =
      active.data.length + past.data.length === 0 ? (
        <EmptyState message="No orders yet. Choose a shop to print your first PDF.">
          {seeShops}
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-12">
          {toPay.length > 0 && <Group title="To pay" orders={toPay.toSorted(readyFirst)} />}
          {(others.length > 0 || toPay.length === 0) && (
            <Group title="Active" query={active} orders={others.toSorted(readyFirst)}>
              <p className="mb-4 text-muted">Nothing is printing or waiting for you.</p>
              {seeShops}
            </Group>
          )}
          <Group title="Past" query={past} orders={past.data}>
            <p className="text-muted">Finished orders will appear here.</p>
          </Group>
        </div>
      );
  } else if (active.error || past.error) {
    const retry = () => Promise.all([active.refetch(), past.refetch()]);
    content = <ErrorState error={active.error ?? past.error} onRetry={retry} />;
  } else {
    content = <SkeletonList label="Loading your orders" />;
  }
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="My orders" />
      {content}
    </div>
  );
}

function Group({ title, query, orders, children }) {
  return (
    <section>
      <h2 className="mb-3 text-title font-bold text-ink">{title}</h2>
      {orders.length === 0 && children}
      <ul className="grid grid-cols-1 gap-3">
        {orders.map((order) => (
          <li key={order.id}>
            <OrderCard order={order} />
          </li>
        ))}
      </ul>
      {query && <LoadMore query={query} />}
    </section>
  );
}
