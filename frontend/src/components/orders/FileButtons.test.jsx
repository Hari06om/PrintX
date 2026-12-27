import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { notifyError } from '../../utils/notify.js';
import { MemoryRouter } from 'react-router';
import { QueueTable } from '../shop/QueueTable.jsx';
import { FileButtons } from './FileButtons.jsx';
import { OrderCard } from './OrderCard.jsx';

vi.mock('../../context/auth.js', () => ({ useAuth: () => ({ user: { name: 'Asha' } }) }));
vi.mock('../../utils/notify.js', () => ({ notifyError: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const order = { id: 'o1', tokenNumber: 7, fileName: 'My notes.pdf', status: 'pending' };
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
  await userEvent.click(screen.getByRole('button', { name: 'Download PDF, token 7' }));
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
  await userEvent.click(screen.getByRole('button', { name: 'Download PDF, token 7' }));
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
  await userEvent.click(screen.getByRole('button', { name: 'Preview PDF, token 7' }));
  await waitFor(() => expect(tab.close).toHaveBeenCalled());
  expect(tab.location.replace).not.toHaveBeenCalled();
});

it('has no buttons once the order has ended', () => {
  show({ status: 'collected' });
  expect(screen.queryByRole('button')).toBeNull();
});

const row = {
  ...order,
  studentName: 'Asha',
  shop: { name: 'Library' },
  pageCount: 1,
  copies: 1,
  options: { colorMode: 'bw', sides: 'single' },
  totalPricePaise: 200,
  createdAt: '2026-12-01T10:00:00Z',
  endedAt: '2026-12-01T11:00:00Z',
};
const lists = {
  'the shop queue': (o) => (
    <QueueTable orders={[o]} onSelect={vi.fn()} finished={o.status === 'collected'} />
  ),
  'My orders': (o) => <OrderCard order={o} />,
};
it.each(Object.entries(lists))('stand in %s only while the order is active', (_name, list) => {
  const page = (status) => (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{list({ ...row, status })}</MemoryRouter>
    </QueryClientProvider>
  );
  const { rerender } = render(page('pending'));
  // jsdom has no media queries, so the queue shows its table and its phone cards together.
  expect(screen.getAllByText('Preview PDF').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Download PDF').length).toBeGreaterThan(0);
  rerender(page('collected'));
  expect(screen.queryByText('Preview PDF')).toBeNull();
  expect(screen.queryByText('Download PDF')).toBeNull();
});
