const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-base font-semibold transition-colors select-none disabled:border-transparent disabled:bg-done-soft disabled:text-done';
const variants = {
  primary: 'bg-brand text-white hover:bg-brand-strong',
  secondary: 'border border-field bg-surface text-ink hover:bg-brand-soft',
  danger: 'border border-danger bg-surface text-danger hover:bg-danger-soft',
  ghost: 'text-link hover:bg-brand-soft',
};

/** Shared by <Button> and by links that look like buttons. */
export const buttonClass = (variant = 'primary', extra = '') =>
  `${base} ${variants[variant]} ${extra}`;

export const inputClass =
  'block min-h-11 w-full rounded-control border border-field bg-surface px-3 py-2 text-base text-body placeholder:text-muted aria-invalid:border-danger';
