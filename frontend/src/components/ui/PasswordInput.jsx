import { Check, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { Field, FieldIcon } from './Field.jsx';
import { inputClass } from './styles.js';

/** With `minLength`, the help line gets a tick as soon as the password is long enough. */
export function PasswordInput({
  label,
  help,
  error,
  minLength,
  onChange,
  onBlur,
  disabled,
  ...props
}) {
  const [shown, setShown] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [length, setLength] = useState(0);
  const Icon = shown ? EyeOff : Eye;
  // Browsers that fill in a password send key events without this function.
  const readCapsLock = (e) => setCapsLock(e.getModifierState?.('CapsLock') ?? false);
  const longEnough = minLength && length >= minLength;

  return (
    <Field
      label={label}
      error={error}
      help={
        minLength ? (
          <span className={`inline-flex items-center gap-1.5 ${longEnough ? 'text-link' : ''}`}>
            {longEnough && <Check className="size-4" aria-hidden="true" />}
            At least {minLength} characters
            {longEnough && <span className="sr-only">: done</span>}
          </span>
        ) : (
          help
        )
      }
    >
      {(field) => (
        <>
          <div className="relative">
            <FieldIcon icon={LockKeyhole} />
            <input
              {...field}
              {...props}
              disabled={disabled}
              type={shown ? 'text' : 'password'}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Enter the password"
              onChange={(e) => {
                setLength(e.target.value.length);
                return onChange?.(e);
              }}
              onKeyDown={readCapsLock}
              onKeyUp={readCapsLock}
              onBlur={(e) => {
                setCapsLock(false);
                return onBlur?.(e);
              }}
              className={`${inputClass} pr-13 pl-12`}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => setShown((s) => !s)}
              aria-label={shown ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-control text-on-input/70 hover:text-on-input"
            >
              <Icon className="size-5" aria-hidden="true" />
            </button>
          </div>
          <p role="status" className="text-sm font-medium text-ink">
            {capsLock && <span className="mt-1 block">Caps Lock is on.</span>}
          </p>
        </>
      )}
    </Field>
  );
}
