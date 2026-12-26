import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';

const show = async () => {
  vi.resetModules(); // the answer is also kept in memory
  const { CookieBanner } = await import('./CookieBanner.jsx');
  return render(<CookieBanner />, { wrapper: MemoryRouter });
};
beforeEach(async () => {
  localStorage.clear();
  await show();
});
const click = (name) => userEvent.click(screen.getByRole('button', { name }));
const saved = () => localStorage.getItem('printx-counting');

it.each([
  ['Allow', 'yes'],
  ['No thanks', 'no'],
])('%s saves "%s" and closes the banner', async (button, answer) => {
  await click(button);
  expect(saved()).toBe(answer);
  expect(screen.queryByRole('region')).toBeNull();
});

it('lets a visitor choose, with counting off until they turn it on', async () => {
  await click('Choose');
  expect(screen.getByRole('switch', { name: /Login cookie/ }).disabled).toBe(true);
  const counting = screen.getByRole('switch', { name: /Visit counting/ });
  expect(counting.checked).toBe(false);
  expect(saved()).toBeNull();
  await userEvent.click(counting);
  await click('Save choices');
  expect(saved()).toBe('yes');
});

it('asks again after an earlier yes, which covered less, but keeps an earlier no', async () => {
  cleanup();
  localStorage.setItem('printx-visit-counting', 'yes');
  const { unmount } = await show();
  expect(screen.getByRole('button', { name: 'Allow' })).toBeTruthy();
  unmount();

  localStorage.setItem('printx-visit-counting', 'no');
  await show();
  expect(screen.queryByRole('region')).toBeNull();
});
