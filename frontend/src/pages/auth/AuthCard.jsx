import { PublicFrame } from '../../components/layout/PublicLayout.jsx';
import { GreenCard } from '../../components/site/GreenCard.jsx';
import { usePageMeta } from '../../hooks/usePageMeta.js';

/** One short form in the green card. */
export function AuthCard({ title, description, intro, children, footer }) {
  usePageMeta(title, description);
  return (
    <PublicFrame>
      <div className="shell pt-4 pb-16 lg:pt-15 lg:pb-25">
        <GreenCard>
          <h1 className="text-4xl leading-tight font-bold lg:text-display">{title}</h1>
          {intro && <p className="mt-3">{intro}</p>}
          <div className="mt-6">{children}</div>
          {footer && <p className="mt-5">{footer}</p>}
        </GreenCard>
      </div>
    </PublicFrame>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-tile bg-danger-soft p-4 text-danger">
      {message}
    </p>
  );
}
