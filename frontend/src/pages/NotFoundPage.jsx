import { Link } from 'react-router';
import { EmptyState } from '../components/ui/States.jsx';
import { buttonClass } from '../components/ui/styles.js';
import { homeOf, useAuth } from '../context/auth.js';
import { usePageMeta } from '../hooks/usePageMeta.js';

export function NotFoundPage() {
  const { user } = useAuth();
  usePageMeta('Page not found');
  return (
    <main className="grid min-h-dvh place-items-center">
      <EmptyState message="This page does not exist.">
        <Link to={homeOf(user)} className={buttonClass('primary')}>
          Go to the home page
        </Link>
      </EmptyState>
    </main>
  );
}
