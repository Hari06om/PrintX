import { ReceiptText, Store } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { homeOf, useAuth } from '../../context/auth.js';
import { AccountMenu } from './AccountMenu.jsx';
import { LiveBadge } from './LiveBadge.jsx';
import { Logo } from './Logo.jsx';

const TABS = {
  student: [
    { to: '/shops', label: 'Shops', icon: Store },
    { to: '/orders', label: 'My orders', icon: ReceiptText },
  ],
  admin: [{ to: '/admin', label: 'All shops', icon: Store }],
};

/** Top bar for students and the admin. Below 640 px the student links become bottom tabs. */
export function StudentLayout({ children }) {
  const { user } = useAuth();
  const tabs = TABS[user.role];
  const hasTabBar = tabs.length > 1;
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 lg:px-8">
          <Link to={homeOf(user)} className="flex rounded-control text-ink">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden h-full flex-1 gap-2 sm:flex">
            {tabs.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className="flex items-center border-b-3 border-transparent px-3 pt-0.5 font-semibold text-body hover:text-link aria-[current=page]:border-brand aria-[current=page]:text-link"
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LiveBadge />
            <AccountMenu />
          </div>
        </div>
      </header>
      <main
        id="main"
        className={`mx-auto max-w-6xl p-4 lg:p-8 print:p-0 ${hasTabBar ? 'max-sm:pb-24' : ''}`}
      >
        {children}
      </main>
      {hasTabBar && <BottomTabs tabs={tabs} />}
    </>
  );
}

export function BottomTabs({ tabs, className = 'sm:hidden' }) {
  return (
    <nav
      aria-label="Main"
      className={`fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] ${className}`}
    >
      {tabs.map(({ to, label, icon: Icon, count }) => (
        <NavLink
          key={to}
          to={to}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-sm font-semibold text-muted aria-[current=page]:text-link"
        >
          <Icon className="size-5" aria-hidden="true" />
          <span>
            {label}
            {count > 0 && <span className="tabular-nums"> ({count})</span>}
          </span>
        </NavLink>
      ))}
    </nav>
  );
}
