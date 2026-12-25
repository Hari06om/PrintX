import { useId } from 'react';
import { inputClass } from './styles.js';

/** Label above, help below, error in red under the field and linked to it. */
export function Field({ label, help, error, children }) {
  const id = useId();
  const describedBy =
    [error && `${id}-error`, help && `${id}-help`].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-xs font-medium text-ink">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-error">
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

/** Sits inside the left edge of a field, in a `relative` box. The field needs `pl-12`. */
export function FieldIcon({ icon: Icon }) {
  return (
    <Icon
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-4.5 size-5 -translate-y-1/2 text-on-input/60"
    />
  );
}

export function Input({ label, help, error, icon, className = '', ...props }) {
  return (
    <Field label={label} help={help} error={error}>
      {(field) => (
        <div className="relative">
          {icon && <FieldIcon icon={icon} />}
          <input
            {...field}
            {...props}
            className={`${inputClass} ${icon ? 'pl-12' : ''} ${className}`}
          />
        </div>
      )}
    </Field>
  );
}

/** options: [value, label] pairs */
export function Select({ label, help, error, options, className = '', ...props }) {
  return (
    <Field label={label} help={help} error={error}>
      {(field) => (
        <select {...field} {...props} className={`${inputClass} ${className}`}>
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
