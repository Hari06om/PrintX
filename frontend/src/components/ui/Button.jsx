import { LoaderCircle } from 'lucide-react';
import { buttonClass } from './styles.js';

/** Shows a spinner and is disabled while saving. */
export function Button({
  variant,
  className,
  busy = false,
  disabled = false,
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={buttonClass(variant, className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
