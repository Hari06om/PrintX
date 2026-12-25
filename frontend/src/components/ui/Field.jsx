import { useId } from 'react';
import { inputClass } from './styles.js';

/** Label above, help below, error in red under the field and linked to it. */
export function Field({ label, help, error, children }) {
  const id = useId();
  const describedBy =
    [error && `${id}-error`, help && `${id}-help`].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-ink">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
      {help && (
        <p id={`${id}-help`} className="mt-1 text-sm text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export function Input({ label, help, error, className = '', ...props }) {
  return (
    <Field label={label} help={help} error={error}>
      {(field) => <input {...field} {...props} className={`${inputClass} ${className}`} />}
    </Field>
  );
}
