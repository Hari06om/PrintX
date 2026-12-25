import { ShopCard } from '../../components/shop/ShopCard.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States.jsx';
import { useShops } from '../../hooks/useShops.js';

const grid = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3';

export function ShopsPage() {
  const { data: shops, error, refetch } = useShops();
  return (
    <>
      <PageHeader title="Where do you want to print?" subtitle="Counts update as orders move." />
      {shops?.length > 0 && (
        <ul className={grid}>
          {shops.map((shop) => (
            <ShopCard key={shop.id} shop={shop} />
          ))}
        </ul>
      )}
      {shops?.length === 0 && <EmptyState message="No shops are set up yet." />}
      {!shops && error && <ErrorState error={error} onRetry={refetch} />}
      {!shops && !error && (
        <div role="status" className={grid}>
          <span className="sr-only">Loading shops</span>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      )}
    </>
  );
}
