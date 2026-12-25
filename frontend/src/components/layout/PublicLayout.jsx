import { Menu, X } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link, Outlet, ScrollRestoration } from 'react-router';
import { homeOf, useAuth } from '../../context/auth.js';
import { useDismiss } from '../../hooks/useDismiss.js';
import { SignUpLink } from '../site/SignUpLink.jsx';
import { ArrowLink } from '../ui/ArrowLink.jsx';
import { SiteFooter } from './SiteFooter.jsx';
import { navLinkClass, SiteHeader } from './SiteHeader.jsx';

const LINKS = [
  ['/#features', 'Features'],
  ['/#how', 'How it works'],
  ['/#shops', 'For shops'],
  ['/#faq', 'FAQ'],
];

export function PublicLayout() {
  return (
    <PublicFrame>
      <Outlet />
    </PublicFrame>
  );
}

/** Header, content and footer of every page that needs no account. */
export function PublicFrame({ children }) {
  const { user } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <SiteHeader
        home="/"
        left={
          !user && (
            <nav aria-label="Main" className="hidden gap-5 lg:flex">
              {LINKS.map(([to, label]) => (
                <Link key={to} to={to} className={navLinkClass}>
                  {label}
                </Link>
              ))}
            </nav>
          )
        }
        right={
          user ? (
            <ArrowLink small to={homeOf(user)}>
              Open PrintX
            </ArrowLink>
          ) : (
            <>
              <Link to="/login" className={`${navLinkClass} max-sm:px-2`}>
                Log in
              </Link>
              <SignUpLink small className="max-sm:hidden" />
              <PhoneMenu />
            </>
          )
        }
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </div>
  );
}

function PhoneMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);
  const Icon = open ? X : Menu;
  return (
    <div ref={ref} className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-full bg-brand text-on-brand"
      >
        <Icon className="size-5" aria-hidden="true" />
      </button>
      {open && (
        <nav
          aria-label="Menu"
          className="absolute inset-x-5 top-full grid rounded-card panel p-5 shadow-xl"
        >
          {LINKS.map(([to, label]) => (
            <Link key={to} to={to} onClick={close} className={`${navLinkClass} px-2 text-section`}>
              {label}
            </Link>
          ))}
          <SignUpLink plain onClick={close} className={`${navLinkClass} px-2 text-section`} />
        </nav>
      )}
    </div>
  );
}
