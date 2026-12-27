import {
  CreditCard,
  ListOrdered,
  ReceiptText,
  ScanLine,
  Settings,
  Store,
  Users,
} from 'lucide-react';
import { NavLink } from 'react-router';
import { homeOf, useAuth } from '../../context/auth.js';
import { useOwnShop } from '../../hooks/useShopQueue.js';
import { AccountMenu } from './AccountMenu.jsx';
import { LiveBadge } from './LiveBadge.jsx';
import { SiteFooter } from './SiteFooter.jsx';
import { navLinkClass, SiteHeader } from './SiteHeader.jsx';

const TABS = {
  student: [
    { to: '/shops', label: 'Shops', icon: Store },
    { to: '/orders', label: 'My orders', icon: ReceiptText },
    { to: '/payments', label: 'Payments', icon: CreditCard },
  ],
  shopkeeper: [
    { to: '/shop/queue', label: 'Queue', icon: ListOrdered },
    { to: '/shop/collect', label: 'Collect', icon: ScanLine },
    { to: '/shop/payments', label: 'Payments', icon: CreditCard },
    { to: '/shop/settings', label: 'Settings', icon: Settings },
  ],
  admin: [
    { to: '/admin', label: 'All shops', icon: Store, end: true }, // not marked on the pages below it
    { to: '/admin/people', label: 'People', icon: Users },
    { to: '/admin/orders', label: 'Orders', icon: ReceiptText },
    { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  ],
};

/** The same frame for every role. Below 640 px the links become tabs at the bottom. */
export function AppLayout({ children }) {
  const { user } = useAuth();
  return user.role === 'shopkeeper' ? (
    <ShopFrame>{children}</ShopFrame>
  ) : (
    <Frame tabs={TABS[user.role]}>{children}</Frame>
  );
}

function ShopFrame({ children }) {
  const { data: shop } = useOwnShop();
  const [queue, ...others] = TABS.shopkeeper;
  return <Frame tabs={[{ ...queue, count: shop?.waitingCount }, ...others]}>{children}</Frame>;
}

function Frame({ tabs, children }) {
  const { user } = useAuth();
  const hasTabBar = tabs.length > 1;
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        home={homeOf(user)}
        left={
          <nav aria-label="Main" className="hidden gap-5 sm:flex">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={`${navLinkClass} border-b-2 border-transparent aria-[current=page]:rounded-none aria-[current=page]:border-ink`}
              >
                <TabLabel {...tab} />
              </NavLink>
            ))}
          </nav>
        }
        right={
          <>
            <LiveBadge />
            <AccountMenu />
          </>
        }
      />
      <main
        id="main"
        className={`shell flex-1 pt-4 pb-16 lg:pt-10 lg:pb-25 print:p-0 ${hasTabBar ? 'max-sm:pb-28' : ''}`}
      >
        {children}
      </main>
      <SiteFooter className={hasTabBar ? 'max-sm:hidden' : ''} />
      {hasTabBar && <BottomTabs tabs={tabs} />}
    </div>
  );
}

const TabLabel = ({ label, count }) => (
  <span>
    {label}
    {count > 0 && <span className="tabular-nums"> ({count})</span>}
  </span>
);

function BottomTabs({ tabs }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      {tabs.map(({ icon: Icon, ...tab }) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-sm font-medium text-muted aria-[current=page]:font-bold aria-[current=page]:text-ink"
        >
          <Icon className="size-5" aria-hidden="true" />
          <TabLabel {...tab} />
        </NavLink>
      ))}
    </nav>
  );
}
