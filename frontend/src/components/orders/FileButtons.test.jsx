import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { notifyError } from '../../utils/notify.js';
import { FileButtons } from './FileButtons.jsx';

vi.mock('../../utils/notify.js', () => ({ notifyError: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const order = { id: 'o1', fileName: 'My notes.pdf', status: 'pending' };
const show = (props) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FileButtons order={{ ...order, ...props }} />
    </QueryClientProvider>,
  );

it('downloads under the original name', async () => {
  const fetch = vi.fn(async () => new Response('pdf'));
  vi.stubGlobal('fetch', fetch);
  URL.createObjectURL = vi.fn(() => 'blob:1');
  URL.revokeObjectURL = vi.fn();
  const names = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    names.push(this.download);
  });
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Download' }));
  await waitFor(() => expect(names).toEqual(['My notes.pdf']));
  expect(fetch.mock.calls[0][0]).toMatch(/\/api\/orders\/o1\/file\?download=1$/);
});

it('shows the message of the server when a download is refused', async () => {
  const body = JSON.stringify({ error: { code: 'INVALID_TRANSITION', message: 'It has ended.' } });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body, { status: 409 })),
  );
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Download' }));
  await waitFor(() => expect(notifyError).toHaveBeenCalled());
  expect(notifyError.mock.calls[0][0].message).toBe('It has ended.');
});

it('closes the new tab again when the preview is refused', async () => {
  const tab = { close: vi.fn(), location: { replace: vi.fn() } };
  vi.stubGlobal(
    'open',
    vi.fn(() => tab),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ order: { status: 'cancelled' } })),
  );
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Preview' }));
  await waitFor(() => expect(tab.close).toHaveBeenCalled());
  expect(tab.location.replace).not.toHaveBeenCalled();
});

it('has no buttons once the order has ended', () => {
  show({ status: 'collected' });
  expect(screen.queryByRole('button')).toBeNull();
});
