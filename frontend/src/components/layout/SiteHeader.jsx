import { Link } from 'react-router';
import { Logo } from './Logo.jsx';

/** Links on the left, the name in the centre, actions on the right. On phones: name, actions. */
export function SiteHeader({ home, left, right }) {
  return (
    <header className="shell relative z-20 flex min-h-20 items-center gap-6 py-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
      <Link to={home} className="flex min-h-11 items-center rounded-tile text-ink lg:order-2">
        <Logo />
      </Link>
      <div className="lg:order-1">{left}</div>
      <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-5 lg:order-3">{right}</div>
    </header>
  );
}

export const navLinkClass =
  'inline-flex min-h-11 items-center rounded-tile font-medium text-ink transition-colors hover:text-muted';
