import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { PasswordInput } from './PasswordInput.jsx';

it('ticks the length, warns about Caps Lock and can show the password', async () => {
  const onChange = vi.fn();
  render(<PasswordInput label="Password" minLength={8} onChange={onChange} />);
  const input = screen.getByLabelText('Password');
  await userEvent.type(input, '1234567');
  expect(screen.queryByText(': done')).toBeNull();
  await userEvent.type(input, '8');
  expect(screen.getByText(': done')).toBeTruthy();
  expect(onChange).toHaveBeenCalledTimes(8);

  fireEvent.keyDown(input, { key: 'A', modifierCapsLock: true });
  expect(screen.getByRole('status').textContent).toBe('Caps Lock is on.');
  fireEvent.blur(input);
  expect(screen.getByRole('status').textContent).toBe('');

  await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(input.type).toBe('text');
});
