import { Mail } from 'lucide-react';
import { Input } from './Field.jsx';

/** Phones show the @ key and do not capitalise or correct the address. */
export function EmailInput(props) {
  return (
    <Input
      label="Email"
      type="email"
      inputMode="email"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      placeholder="you@example.com"
      icon={Mail}
      {...props}
    />
  );
}
