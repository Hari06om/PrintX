import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError, api, uploadOrder } from '../../services/api.js';
import { NewOrderPage } from './NewOrderPage.jsx';

vi.mock('../../services/api.js', async (original) => ({
  ...(await original()),
  api: vi.fn(),
  uploadOrder: vi.fn(),
}));

const shop = {
  id: 's1',
  name: 'Block 34',
  location: 'Ground floor',
  isOpen: true,
  accepting: true,
  waitingCount: 0,
  maxWaitingOrders: 20,
  pricing: { bwPerPagePaise: 200, colorPerPagePaise: 1000 },
  supports: { color: true, duplex: false },
};
const photo = new File(['x'], 'photo.png', { type: 'image/png' }); // one page, no pdf-lib

let queryClient;
beforeEach(() => {
  vi.resetAllMocks();
  queryClient = new QueryClient();
  api.mockResolvedValue({ shop });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/shops/s1/order']}>
        <Routes>
          <Route path="/shops/:id/order" element={<NewOrderPage />} />
          <Route path="/orders/:id" element={<p>Order page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
});

it('does not send without a file or with impossible copies', async () => {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Place order' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/choose a pdf/i);

  await user.upload(screen.getByLabelText(/choose a pdf/i), photo);
  await user.clear(screen.getByLabelText('Copies'));
  await user.type(screen.getByLabelText('Copies'), '51');
  await user.click(screen.getByRole('button', { name: 'Place order' }));
  expect(await screen.findByText(/from 1 to 50/)).toBeTruthy();
  expect(uploadOrder).not.toHaveBeenCalled();
});

it('disables the button while sending, shows the error, and retries with the same key', async () => {
  const user = userEvent.setup();
  let refuse;
  uploadOrder.mockReturnValueOnce(new Promise((_, reject) => (refuse = reject)));
  await user.upload(await screen.findByLabelText(/choose a pdf/i), photo);
  await user.click(screen.getByRole('button', { name: 'One copy more' }));
  expect(await screen.findByText('₹4')).toBeTruthy(); // 1 page x 2 copies x Rs 2

  await user.click(screen.getByRole('button', { name: 'Place order' }));
  expect((await screen.findByRole('button', { name: 'Placing order' })).disabled).toBe(true);

  refuse(
    new ApiError(502, { code: 'STORAGE_FAILED', message: 'Upload failed. Please try again.' }),
  );
  expect((await screen.findByRole('alert')).textContent).toMatch(/upload failed/i);
  expect(screen.getByLabelText('Copies').value).toBe('2'); // settings are kept

  uploadOrder.mockResolvedValueOnce({ order: { id: 'o1', tokenNumber: 7 } });
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.getByText('Order page')).toBeTruthy());
  const [first, second] = uploadOrder.mock.calls.map(([input]) => input);
  expect(second.requestId).toBe(first.requestId);
  expect(second).toMatchObject({ copies: 2, colorMode: 'bw', sides: 'single', shopId: 's1' });
});

it('uses a new key once the order was changed, so the old order never comes back', async () => {
  const user = userEvent.setup();
  // The reply got lost: the server may have saved the first order.
  uploadOrder.mockRejectedValue(new ApiError(0, { code: 'UPLOAD_STOPPED', message: 'Stopped.' }));
  await user.upload(await screen.findByLabelText(/choose a pdf/i), photo);
  await user.click(screen.getByRole('button', { name: 'Place order' }));
  await user.click(await screen.findByRole('button', { name: 'One copy more' }));
  await user.click(await screen.findByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(uploadOrder).toHaveBeenCalledTimes(2));
  const [first, second] = uploadOrder.mock.calls.map(([input]) => input);
  expect(second.copies).toBe(2);
  expect(second.requestId).not.toBe(first.requestId);
});

it('keeps the sides choice reachable when the shop stops printing double-sided', async () => {
  const user = userEvent.setup();
  await screen.findByRole('button', { name: 'Place order' });
  const offer = (duplex) =>
    act(() =>
      queryClient.setQueryData(['shops', 's1'], { ...shop, supports: { color: true, duplex } }),
    );
  offer(true);
  await user.click(await screen.findByLabelText('Double-sided'));
  offer(false);
  await user.click(await screen.findByLabelText('Single-sided'));
  await user.upload(screen.getByLabelText(/choose a pdf/i), photo);
  await user.click(screen.getByRole('button', { name: 'Place order' }));
  await waitFor(() => expect(uploadOrder).toHaveBeenCalled());
  expect(uploadOrder.mock.calls[0][0].sides).toBe('single');
});
