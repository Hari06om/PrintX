const base =
  'inline-flex min-h-12.5 items-center justify-center gap-2 rounded-control px-7.5 py-2 text-base leading-tight font-medium transition-colors select-none disabled:bg-done-soft disabled:text-done';
const variants = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong',
  secondary: 'bg-input text-on-input hover:bg-brand-soft hover:text-ink',
  danger: 'bg-danger-soft text-danger hover:bg-danger hover:text-paper',
  ghost: '!px-4 text-link hover:bg-brand-soft',
};

/** Shared by <Button> and by links that look like buttons. */
export const buttonClass = (variant = 'primary', extra = '') =>
  `${base} ${variants[variant]} ${extra}`;

export const inputClass =
  'block min-h-12.5 w-full rounded-control border-2 border-transparent bg-input px-4 py-2.5 text-base text-on-input placeholder:text-on-input/65 hover:border-field focus:border-ink focus:outline-none aria-invalid:border-danger sm:text-sm';
