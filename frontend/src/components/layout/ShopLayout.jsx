import { KeyRound, ListOrdered, LogOut, ScanLine, Settings } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { useAuth } from '../../context/auth.js';
import { useOwnShop } from '../../hooks/useShopQueue.js';
import { notifyError } from '../../utils/notify.js';
import { AccountMenu } from './AccountMenu.jsx';
import { LiveBadge } from './LiveBadge.jsx';
import { BottomTabs } from './StudentLayout.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

const item =
  'relative flex min-h-11 w-full items-center justify-center gap-3 rounded-control px-3 font-semibold text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-white lg:justify-start aria-[current=page]:bg-white/15 aria-[current=page]:text-white';
const labelClass = 'sr-only lg:not-sr-only'; // tablets show icons only

/** Full sidebar on desktop, icons on tablets, bottom tabs on phones. */
export function ShopLayout({ children }) {
  const { logout } = useAuth();
  const { data: shop } = useOwnShop();
  const tabs = [
    { to: '/shop/queue', label: 'Queue', icon: ListOrdered, count: shop?.waitingCount },
    { to: '/shop/collect', label: 'Collect', icon: ScanLine },
    { to: '/shop/settings', label: 'Settings', icon: Settings },
  ];
  return (
    <div className="sm:flex">
      <aside className="sticky top-0 hidden h-dvh w-20 shrink-0 flex-col gap-1 overflow-y-auto bg-sidebar p-3 text-white sm:flex lg:w-60">
        <div className="mb-6 flex items-center justify-center gap-2 p-1 lg:justify-start">
          <img src="/favicon.svg" alt="" className="size-8 rounded-[7px] ring-1 ring-white/30" />
          <span className={`${labelClass} text-section font-bold`}>PrintX</span>
        </div>
        <div className="mb-4 hidden px-3 lg:block">
          <p className="font-semibold">{shop?.name ?? '\u00a0'}</p>
          <p className="text-sm text-white/75">
            {shop && (shop.isOpen ? 'Open for orders' : 'Closed for new orders')}
          </p>
        </div>
        <nav aria-label="Main" className="grid gap-1">
          {tabs.map(({ to, label, icon: Icon, count }) => (
            <NavLink key={to} to={to} title={label} className={item}>
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className={labelClass}>{label}</span>
              {count > 0 && (
                <span className="absolute top-0 right-0 rounded-full bg-white px-1.5 text-xs leading-5 text-[#142b4a] tabular-nums lg:static lg:ml-auto lg:bg-white/20 lg:px-2 lg:text-sm lg:text-white">
                  {count}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto grid gap-1 pt-4">
          <ThemeToggle className={item} labelClass={labelClass} />
          <Link to="/password" title="Change password" className={item}>
            <KeyRound className="size-5 shrink-0" aria-hidden="true" />
            <span className={labelClass}>Change password</span>
          </Link>
          <button
            type="button"
            title="Log out"
            className={item}
            onClick={() => logout().catch(notifyError)}
          >
            <LogOut className="size-5 shrink-0" aria-hidden="true" />
            <span className={labelClass}>Log out</span>
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center gap-2 border-b border-line bg-surface px-4 sm:hidden">
          <p className="min-w-0 flex-1 truncate font-bold text-ink">{shop?.name ?? 'PrintX'}</p>
          <LiveBadge />
          <AccountMenu />
        </header>
        <main id="main" className="p-4 max-sm:pb-24 lg:p-8 print:p-0">
          {children}
        </main>
      </div>
      <BottomTabs tabs={tabs} />
    </div>
  );
}
