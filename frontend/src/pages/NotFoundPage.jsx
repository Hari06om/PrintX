import { Link } from 'react-router';
import emptyTray from '../assets/empty-tray.svg';
import { buttonClass } from '../components/ui/styles.js';
import { homeOf, useAuth } from '../context/auth.js';
import { usePageMeta } from '../hooks/usePageMeta.js';

export function NotFoundPage() {
  const { user } = useAuth();
  usePageMeta('Page not found');
  return (
    <div className="flex flex-col items-center shell gap-4 py-16 lg:py-25 text-center">
      <img src={emptyTray} alt="" width="140" height="96" />
      <p className="font-serif text-section text-muted">Error 404</p>
      <h1 className="text-4xl leading-tight font-bold lg:text-display text-ink">
        This page does not exist.
      </h1>
      <p className="max-w-sm">The address may be mistyped, or the page may have moved.</p>
      <Link to={user ? homeOf(user) : '/'} className={buttonClass('primary')}>
        Go to the home page
      </Link>
    </div>
  );
}
