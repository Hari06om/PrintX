import { Link, Outlet, ScrollRestoration } from 'react-router';
import { homeOf, useAuth } from '../../context/auth.js';
import { buttonClass } from '../ui/styles.js';
import { Logo } from './Logo.jsx';
import { SiteFooter } from './SiteFooter.jsx';

export function PublicLayout() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 lg:px-8">
        <Link to="/" className="flex rounded-control text-ink">
          <Logo />
        </Link>
        <Link to={user ? homeOf(user) : '/login'} className={buttonClass('ghost')}>
          {user ? 'Open PrintX' : 'Log in'}
        </Link>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 lg:px-8">
        <Outlet />
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </div>
  );
}
