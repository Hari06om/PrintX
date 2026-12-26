import { CloudAlert } from 'lucide-react';
import emptyTray from '../../assets/empty-tray.svg';
import { Button } from './Button.jsx';

/** Grey placeholder in the shape of the content. */
export const Skeleton = ({ className = '' }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-tile bg-surface ${className}`} />
);

export function SkeletonList({ count = 3, className = 'h-24', label = 'Loading' }) {
  return (
    <div role="status" className="grid gap-4">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={className} />
      ))}
    </div>
  );
}

/** A short sentence and one next step. */
export function EmptyState({ message, children }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <img src={emptyTray} alt="" className="h-24" />
      <p className="max-w-sm text-body">{message}</p>
      {children}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <CloudAlert className="size-10 text-danger" aria-hidden="true" />
      <p className="max-w-sm text-body">{error?.message ?? 'Something went wrong.'}</p>
      {onRetry && (
        <Button variant="secondary" onClick={() => onRetry()}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function LoadMore({ query }) {
  if (!query.hasNextPage) return null;
  return (
    <div className="mt-4 text-center">
      <Button
        variant="secondary"
        busy={query.isFetchingNextPage}
        onClick={() => query.fetchNextPage()}
      >
        Show more
      </Button>
    </div>
  );
}
