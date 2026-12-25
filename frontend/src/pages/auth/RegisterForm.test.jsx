import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SignUpLink } from '../../components/site/SignUpLink.jsx';
import { AuthContext } from '../../context/auth.js';
import { api } from '../../services/api.js';
import { saveConsent } from '../../utils/consent.js';
import { RegisterForm } from './RegisterForm.jsx';

vi.mock('../../services/api.js', () => ({ api: vi.fn(async () => null) }));
vi.mock('../../utils/notify.js', () => ({ notifyError: vi.fn() }));

const createAccount = vi.fn();
const events = () => api.mock.calls.map(([, { body }]) => body.event);
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create a free account' }));
const open = () =>
  render(
    <AuthContext value={{ register: createAccount }}>
      <SignUpLink />
      <RegisterForm />
    </AuthContext>,
    { wrapper: MemoryRouter },
  );
const fill = async () => {
  await userEvent.type(screen.getByLabelText('Name'), 'Asha');
  await userEvent.type(screen.getByLabelText('Email'), 'asha@test.dev');
  await userEvent.type(screen.getByLabelText('Password'), 'long-enough');
};

beforeEach(() => {
  vi.clearAllMocks();
  createAccount.mockReset().mockResolvedValue({});
  saveConsent('no');
});
afterEach(() => {
  cleanup(); // before the fake Turnstile goes away
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('counts sign-up clicks and completed sign-ups only after a yes', async () => {
  open();
  const link = screen.getByRole('link', { name: 'Create a free account' });
  await userEvent.click(link);
  await fill();
  await submit();
  expect(createAccount).toHaveBeenCalledOnce();
  expect(api).not.toHaveBeenCalled();

  act(() => saveConsent('yes'));
  await userEvent.click(link);
  createAccount.mockRejectedValueOnce(Object.assign(new Error('Taken'), { code: 'EMAIL_TAKEN' }));
  await submit();
  expect(events()).toEqual(['signup_click']); // a refused sign-up is not a completed one
  await submit();
  expect(events()).toEqual(['signup_click', 'signup_done']);
});

it('sends the Turnstile token, and asks for a new one after a failure', async () => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
  const turnstile = { render: vi.fn(() => 'widget'), remove: vi.fn() };
  vi.stubGlobal('turnstile', turnstile);
  const give = (token) => act(() => turnstile.render.mock.lastCall[1].callback(token));
  open();
  expect(turnstile.render).not.toHaveBeenCalled(); // nothing before the form is used
  await fill();
  expect(turnstile.render).toHaveBeenCalledOnce();

  await submit();
  expect(createAccount).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toMatch(/Finish the spam check/);

  give('first');
  createAccount.mockRejectedValueOnce(Object.assign(new Error('No'), { code: 'SPAM_CHECK' }));
  await submit();
  expect(createAccount.mock.lastCall[0].turnstileToken).toBe('first');
  expect(turnstile.remove).toHaveBeenCalledWith('widget');
  expect(turnstile.render).toHaveBeenCalledTimes(2);

  await submit(); // the used token is not sent again
  expect(createAccount).toHaveBeenCalledOnce();
  give('second');
  await submit();
  expect(createAccount.mock.lastCall[0].turnstileToken).toBe('second');
});

it('does not send an expired token, and tells a failed check from a blocked one', async () => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const turnstile = { render: vi.fn(() => 'widget'), remove: vi.fn() };
  vi.stubGlobal('turnstile', turnstile);
  const widget = () => turnstile.render.mock.lastCall[1];
  open();
  await fill();
  act(() => widget().callback('old'));
  act(() => widget()['expired-callback']());
  await submit();
  expect(createAccount).not.toHaveBeenCalled();

  act(() => widget()['error-callback']('110200'));
  expect(screen.getByRole('alert').textContent).toMatch(/did not work/);
  expect(warn).toHaveBeenCalledWith('Turnstile check failed', '110200');
  await submit();
  expect(turnstile.render).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});

it('shows the check when the form was filled in without focus', async () => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
  const turnstile = { render: vi.fn(() => 'widget'), remove: vi.fn() };
  vi.stubGlobal('turnstile', turnstile);
  const { container } = open();
  for (const [label, value] of [
    ['Name', 'Asha'],
    ['Email', 'asha@test.dev'],
    ['Password', 'long-enough'],
  ]) {
    fireEvent.input(screen.getByLabelText(label), { target: { value } });
  }
  expect(turnstile.render).not.toHaveBeenCalled();
  await act(async () => fireEvent.submit(container.querySelector('form')));
  expect(turnstile.render).toHaveBeenCalledOnce();
});

it('says so when Turnstile is blocked, and tries again on the next press', async () => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
  const script = () => document.querySelector('script[src*="challenges.cloudflare.com"]');
  open();
  await fill();
  // Blocked outright, then answered with an empty script.
  for (const block of ['onerror', 'onload']) {
    await act(async () => script()[block]());
    expect(screen.getByRole('alert').textContent).toMatch(/could not load/);
    expect(script()).toBeNull();
    await submit();
    expect(script()).not.toBeNull();
  }
  expect(createAccount).not.toHaveBeenCalled();
  await act(async () => script().onerror()); // stops its timer
});
