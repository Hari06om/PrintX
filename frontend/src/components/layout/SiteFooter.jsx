import { Link } from 'react-router';

const link = 'inline-flex min-h-11 items-center px-2 text-link underline';

export function SiteFooter() {
  return (
    <footer className="no-print mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 px-4 py-4 text-sm">
      <Link to="/privacy" className={link}>
        Privacy
      </Link>
      <Link to="/terms" className={link}>
        Terms
      </Link>
      <Link to="/privacy#cookies" className={link}>
        Cookie settings
      </Link>
    </footer>
  );
}
