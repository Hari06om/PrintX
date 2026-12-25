import { useEffect } from 'react';

/** The one page title. It also names the browser tab. */
export function PageHeader({ title, subtitle, children }) {
  useEffect(() => {
    document.title = `${title} · PrintX`;
  }, [title]);
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-title font-bold text-ink">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
