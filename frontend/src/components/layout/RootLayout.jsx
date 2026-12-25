import { Outlet } from 'react-router';
import { CookieBanner } from './CookieBanner.jsx';

export function RootLayout() {
  return (
    <>
      <a
        href="#main"
        className="no-print sr-only z-50 rounded-control bg-surface focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:p-3"
      >
        Skip to content
      </a>
      <CookieBanner />
      <Outlet />
    </>
  );
}
