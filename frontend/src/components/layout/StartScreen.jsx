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
    <div role="status" className="mx-auto max-w-5xl p-4 lg:p-8">
      <Skeleton className="mb-8 h-11" />
      <Skeleton className="mb-6 h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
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
