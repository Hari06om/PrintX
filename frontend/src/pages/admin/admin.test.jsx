import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../../services/api.js';
import AdminOrdersPage from './AdminOrdersPage.jsx';
import AdminPage from './AdminPage.jsx';
import PeoplePage from './PeoplePage.jsx';

vi.mock('../../services/api.js', () => ({ api: vi.fn() }));
vi.mock('../../utils/notify.js', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const shop = (id, name) => ({
  id,
  name,
  location: 'Campus',
  isOpen: true,
  accepting: true,
  closedByAdmin: false,
  waitingCount: 0,
  maxWaitingOrders: 20,
  pricing: { bwPerPagePaise: 250, colorPerPagePaise: 1000 },
  supports: { color: true },
  shopkeepers:
    id === 's1' ? [{ id: 'k1', name: 'Meera', email: 'meera@test.dev', shopId: 's1' }] : [],
});
const users = [
  { id: 'u1', name: 'Asha', email: 'a@test.dev', role: 'student', status: 'active' },
  { id: 'u2', name: 'Boss', email: 'b@test.dev', role: 'admin', status: 'active' },
  { id: 'u3', name: 'Ravi', email: 'r@test.dev', role: 'shopkeeper', status: 'deactivated' },
].map((u) => ({ ...u, createdAt: '2026-12-01T10:00:00Z' }));
const order = {
  id: 'o1',
  tokenNumber: 7,
  status: 'collected',
  studentName: 'Asha',
  shop: { name: 'Library' },
  pageCount: 2,
  copies: 1,
  options: { colorMode: 'bw' },
  totalPricePaise: 500,
  paymentStatus: 'paid',
  paidAt: '2026-12-01T11:00:00Z',
  createdAt: '2026-12-01T10:00:00Z',
};
const summary = { orders: 3, collected: 2, paidPaise: 500, unrecordedPaise: 700, shops: [] };

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close() {
    this.open = false;
  };
  api.mockReset();
  api.mockImplementation(async (path, { method } = {}) => {
    if (method) return { shop: shop('s1', 'Library') };
    if (path.startsWith('/admin/users')) return { users, page: 1, hasMore: false };
    if (path.startsWith('/admin/orders/summary')) return { summary };
    if (path.startsWith('/admin/orders')) return { orders: [order], page: 1, hasMore: false };
    if (path === '/admin/shops') return { shops: [shop('s1', 'Library'), shop('s2', 'Block 34')] };
    if (path === '/admin/shop-requests') return { requests: [] };
    return { visits: { today: 0, last7Days: 0, last30Days: 0, pages: [], events: {} } };
  });
});
afterEach(cleanup);

const show = (page) =>
  render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
const press = async (name, where = screen) =>
  userEvent.click(await where.findByRole('button', { name }));
const inDialog = () => within(screen.getByRole('dialog'));
const sent = (path, body) =>
  waitFor(() => expect(api).toHaveBeenCalledWith(path, { method: 'PATCH', body }));

it('asks before it blocks, and never offers to block an admin', async () => {
  show(<PeoplePage />);
  await press('Block Asha');
  expect(api.mock.calls.every(([, options]) => !options)).toBe(true);
  await press('Block', inDialog());
  await sent('/admin/users/u1/status', { status: 'suspended' });
  expect(screen.queryByRole('button', { name: 'Block Boss' })).toBeNull();
  await press('Unblock Ravi');
  await press('Unblock', inDialog());
  await sent('/admin/users/u3/status', { status: 'active' });
});

it('moves and removes a shopkeeper', async () => {
  show(<AdminPage />);
  await press('Move or remove Meera');
  expect(inDialog().getByRole('button', { name: 'Move' }).disabled).toBe(true);
  await userEvent.selectOptions(inDialog().getByLabelText('Shop'), 's2');
  await press('Move', inDialog());
  await sent('/admin/shopkeepers/k1/shop', { shopId: 's2' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await press('Move or remove Meera');
  await press('Remove', inDialog());
  await press('Remove', inDialog()); // the second step asks again
  await sent('/admin/users/k1/status', { status: 'deactivated' });
});

it('edits and closes a shop', async () => {
  show(<AdminPage />);
  await press('Edit Library');
  const name = inDialog().getByLabelText('Shop name');
  expect(inDialog().getByLabelText('B/W, ₹ per page').value).toBe('2.5');
  await userEvent.clear(name);
  await userEvent.type(name, 'Main library');
  await press('Save shop', inDialog());
  await sent('/admin/shops/s1', {
    name: 'Main library',
    location: 'Campus',
    maxWaitingOrders: 20,
    pricing: { bwPerPagePaise: 250, colorPerPagePaise: 1000 },
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await press('Close Library');
  await press('Close shop', inDialog());
  await sent('/admin/shops/s1', { closedByAdmin: true });
});

it('shows orders, payments and totals, with filters and no way to a file', async () => {
  show(<AdminOrdersPage />);
  expect(await screen.findByText('Token 7 · Asha')).toBeTruthy();
  expect(await screen.findByText('₹7')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /preview|download|open/i })).toBeNull();
  await userEvent.selectOptions(screen.getByLabelText('Payment'), 'paid');
  await waitFor(() =>
    expect(api.mock.calls.some(([path]) => /orders\?.*payment=paid/.test(path))).toBe(true),
  );
});

it('opens the order list on the current day, however long the tab was open', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2030, 0, 15, 12) });
  try {
    show(<AdminOrdersPage />);
    expect((await screen.findByLabelText('To')).value).toBe('2030-01-15');
  } finally {
    vi.useRealTimers();
  }
});

it('searches once after typing stops, not for every letter', async () => {
  show(<PeoplePage />);
  await screen.findByText('Asha');
  api.mockClear();
  await userEvent.type(screen.getByLabelText('Name or email'), 'ravi');
  await waitFor(() => expect(api).toHaveBeenCalled());
  expect(api.mock.calls.map(([path]) => path)).toEqual([expect.stringContaining('q=ravi')]);
});
