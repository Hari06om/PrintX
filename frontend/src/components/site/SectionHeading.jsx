/** A large centred title with a muted line under it. */
export function SectionHeading({ title, children, align = 'center', className = '' }) {
  const centred = align === 'center';
  return (
    <div className={`${centred ? 'mx-auto max-w-[700px] text-center' : ''} ${className}`}>
      <h2 className="text-4xl leading-tight font-bold text-balance text-ink lg:text-display">
        {title}
      </h2>
      {children && <p className="mt-4 text-muted">{children}</p>}
    </div>
  );
}
