import { Link } from 'react-router';
import { useAuth } from '../../context/auth.js';
import { SignUpLink } from '../site/SignUpLink.jsx';

const link =
  'inline-flex min-h-11 items-center rounded-tile text-[#8c8c8c] transition-colors hover:text-white focus-visible:outline-white';
const LEFT = [
  ['/#features', 'Features'],
  ['/#how', 'How it works'],
  ['/#faq', 'FAQ'],
];
const RIGHT = [
  ['/register/shop', 'Register your shop'],
  ['/login', 'Log in'],
];
const LEGAL = [
  ['/privacy', 'Privacy policy'],
  ['/terms', 'Terms and conditions'],
  ['/privacy#cookies', 'Cookie settings'],
];

/** Someone who is logged in needs no links to the home page or the login. */
export function SiteFooter({ className = '' }) {
  const { user } = useAuth();
  return (
    <footer className={`bg-black py-12 text-white lg:py-20 ${className}`}>
      <div className="shell">
        <nav
          aria-label="Footer"
          className="flex flex-col items-center gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]"
        >
          <Links items={user ? [] : LEFT} className="lg:justify-start" />
          <Link
            to="/"
            className="order-first inline-flex min-h-11 items-center text-title font-bold tracking-tight lg:order-none"
          >
            PrintX
          </Link>
          <Links items={user ? [] : RIGHT} className="lg:justify-end">
            {!user && <SignUpLink plain className={link} />}
          </Links>
        </nav>
        <div className="mt-6 flex flex-wrap justify-center gap-x-5 text-xs">
          <Links items={LEGAL} />
        </div>
        <p className="mt-4 text-center text-xs text-[#8c8c8c]">© 2026 PrintX</p>
      </div>
    </footer>
  );
}

const Links = ({ items, className = '', children }) => (
  <div className={`flex flex-wrap justify-center gap-x-5 ${className}`}>
    {children}
    {items.map(([to, label]) => (
      <Link key={to} to={to} className={link}>
        {label}
      </Link>
    ))}
  </div>
);
