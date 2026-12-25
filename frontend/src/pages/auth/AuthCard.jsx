import { Link } from 'react-router';
import { Logo } from '../../components/layout/Logo.jsx';
import { SiteFooter } from '../../components/layout/SiteFooter.jsx';
import { usePageMeta } from '../../hooks/usePageMeta.js';

export function AuthCard({ title, description, intro, children, footer }) {
  usePageMeta(title, description);
  return (
    <main id="main" className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 text-center text-ink">
          <Link to="/" className="inline-flex rounded-control">
            <Logo className="!text-title" />
          </Link>
          <p className="mt-2 text-muted">Campus printing, without the waiting-room confusion.</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4 sm:p-6">
          <h1 className="mb-4 text-title font-bold text-ink">{title}</h1>
          {intro && <p className="mb-4">{intro}</p>}
          {children}
        </div>
        {footer && <p className="mt-4 text-center">{footer}</p>}
        <SiteFooter />
      </div>
    </main>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-control bg-danger-soft p-3 text-danger">
      {message}
    </p>
  );
}
