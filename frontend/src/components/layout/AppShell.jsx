import { Suspense } from 'react';
import { Navigate, Outlet, ScrollRestoration } from 'react-router';
import { useAuth } from '../../context/auth.js';
import { LiveContext } from '../../context/live.js';
import { useLiveQueue } from '../../hooks/useLiveQueue.js';
import { useOnline } from '../../hooks/useOnline.js';
import { SkeletonList } from '../ui/States.jsx';
import { ShopLayout } from './ShopLayout.jsx';
import { StudentLayout } from './StudentLayout.jsx';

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
  const Layout = user.role === 'shopkeeper' ? ShopLayout : StudentLayout;
  return (
    <LiveContext value={live}>
      <a
        href="#main"
        className="no-print sr-only z-50 rounded-control bg-surface focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:p-3"
      >
        Skip to content
      </a>
      {!online && (
        <p
          role="status"
          className="no-print sticky top-0 z-40 bg-wait-soft px-4 py-2 text-center text-sm font-semibold text-wait"
        >
          You are offline. Showing the last known queue.
        </p>
      )}
      <Layout>
        <Suspense fallback={<SkeletonList />}>
          <Outlet />
        </Suspense>
      </Layout>
      <ScrollRestoration />
    </LiveContext>
  );
}
