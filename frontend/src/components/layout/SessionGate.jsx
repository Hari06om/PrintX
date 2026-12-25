import { Suspense } from 'react';
import { Outlet } from 'react-router';
import { useAuth } from '../../context/auth.js';
import { StartScreen } from './StartScreen.jsx';

/** Waits for the session. Public pages stay outside, so they show at once. */
export function SessionGate() {
  const { loading, error, retry } = useAuth();
  if (loading || error) return <StartScreen error={error} onRetry={retry} />;
  return (
    <Suspense fallback={<StartScreen />}>
      <Outlet />
    </Suspense>
  );
}
