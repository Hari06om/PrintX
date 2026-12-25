import { Outlet } from 'react-router';
import { useVisitCounter } from '../../hooks/useVisitCounter.js';
import { CookieBanner } from './CookieBanner.jsx';

export function RootLayout() {
  useVisitCounter();
  return (
    <>
      <a
        href="#main"
        className="no-print sr-only z-50 rounded-control bg-brand text-on-brand focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:p-3"
      >
        Skip to content
      </a>
      <CookieBanner />
      <Outlet />
    </>
  );
}
