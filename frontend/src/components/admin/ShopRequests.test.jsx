import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { api } from '../../services/api.js';
import { ShopRequests } from './ShopRequests.jsx';

vi.mock('../../services/api.js', () => ({ api: vi.fn() }));
vi.mock('../../utils/notify.js', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

it('asks before it approves, then the request leaves the list', async () => {
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close() {
    this.open = false;
  };
  let requests = [
    {
      id: 'r1',
      name: 'Meera',
      email: 'meera@test.dev',
      shopName: 'Hostel Stationers',
      location: 'BH-3 market',
      pricing: { bwPerPagePaise: 150, colorPerPagePaise: 900 },
      createdAt: '2026-12-25T10:00:00Z',
    },
  ];
  api.mockImplementation(async (path, { method } = {}) => {
    if (method === 'POST') requests = [];
    return { requests };
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ShopRequests />
    </QueryClientProvider>,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Approve Hostel Stationers' }));
  expect(api).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole('button', { name: 'Approve shop' }));
  expect(api).toHaveBeenCalledWith('/admin/shop-requests/r1/approve', { method: 'POST' });
  await waitFor(() => expect(screen.queryByText('Hostel Stationers')).toBeNull());
});
