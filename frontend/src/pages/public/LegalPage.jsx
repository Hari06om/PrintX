import { usePageMeta } from '../../hooks/usePageMeta.js';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL;

export function LegalPage({ title, description, updated, intro, children }) {
  usePageMeta(title, description);
  return (
    <article className="shell max-w-[800px] pt-8 pb-16 lg:pt-15 lg:pb-25">
      <h1 className="text-4xl leading-tight font-bold lg:text-display text-ink">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated: {updated}</p>
      <p className="mt-4 text-section">{intro}</p>
      {children}
    </article>
  );
}

export function LegalSection({ id, title, children }) {
  return (
    <section id={id} className="mt-12 grid gap-3">
      <h2 className="text-title font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

export const BulletList = ({ items }) => (
  <ul className="grid list-disc gap-2 pl-5">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

export function ContactLine() {
  if (!CONTACT_EMAIL) return <p>Ask at any PrintX shop counter, and they will pass it on.</p>;
  return (
    <p>
      Write to{' '}
      <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-link underline">
        {CONTACT_EMAIL}
      </a>
      .
    </p>
  );
}
