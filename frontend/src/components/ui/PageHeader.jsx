import { usePageMeta } from '../../hooks/usePageMeta.js';

/** The one page title. It also names the browser tab. */
export function PageHeader({ title, subtitle, children }) {
  usePageMeta(title);
  return (
    <div className="mb-8 flex flex-wrap items-start lg:mb-12 justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-4xl leading-tight font-bold text-ink lg:text-display">{title}</h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
