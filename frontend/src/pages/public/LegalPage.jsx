import { usePageMeta } from '../../hooks/usePageMeta.js';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL;

export function LegalPage({ title, description, updated, intro, children }) {
  usePageMeta(title, description);
  return (
    <article className="mx-auto max-w-2xl py-8">
      <h1 className="text-3xl font-bold text-ink">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated: {updated}</p>
      <p className="mt-4 text-section">{intro}</p>
      {children}
    </article>
  );
}

export function LegalSection({ id, title, children }) {
  return (
    <section id={id} className="mt-8 grid gap-3">
      <h2 className="text-section font-semibold text-ink">{title}</h2>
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
      <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-link underline">
        {CONTACT_EMAIL}
      </a>
      .
    </p>
  );
}
