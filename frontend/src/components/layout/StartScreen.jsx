import { useEffect, useState } from 'react';
import { ErrorState, Skeleton } from '../ui/States.jsx';

/** Shown before the session is known. The free host can need a minute to wake up. */
export function StartScreen({ error, onRetry }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return (
    <div role="status" className="shell py-5">
      <Skeleton className="mb-10 h-11" />
      <Skeleton className="mb-10 h-14 max-w-lg" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
      <p className="mt-8 text-center text-muted">
        {slow ? (
          'Waking up the server. This can take up to a minute.'
        ) : (
          <span className="sr-only">Loading PrintX</span>
        )}
      </p>
    </div>
  );
}
