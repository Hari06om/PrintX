import { Suspense } from 'react';
import { Navigate, Outlet, ScrollRestoration } from 'react-router';
import { useAuth } from '../../context/auth.js';
import { LiveContext } from '../../context/live.js';
import { useLiveQueue } from '../../hooks/useLiveQueue.js';
import { useOnline } from '../../hooks/useOnline.js';
import { SkeletonList } from '../ui/States.jsx';
import { AppLayout } from './AppLayout.jsx';

export function AppShell() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/password" replace />;
  return <LiveShell user={user} key={user.id} />;
}

/** One socket for the whole session, whichever screen is open. */
function LiveShell({ user }) {
  const live = useLiveQueue(user);
  const online = useOnline();
  return (
    <LiveContext value={live}>
      {!online && (
        <p
          role="status"
          className="no-print sticky top-0 z-40 bg-wait-soft px-4 py-2 text-center text-sm font-medium text-wait"
        >
          You are offline. Showing the last known queue.
        </p>
      )}
      <AppLayout>
        <Suspense fallback={<SkeletonList />}>
          <Outlet />
        </Suspense>
      </AppLayout>
      <ScrollRestoration />
    </LiveContext>
  );
}
