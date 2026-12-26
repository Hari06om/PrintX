import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { api } from '../../services/api.js';
import SettingsPage from './SettingsPage.jsx';

vi.mock('../../services/api.js', () => ({ api: vi.fn() }));

const shop = {
  id: 's1',
  isOpen: true,
  waitingCount: 0,
  maxWaitingOrders: 20,
  avgMinutesPerOrder: 3,
  pricing: { bwPerPagePaise: 200, colorPerPagePaise: 1000 },
  supports: { color: true, duplex: false },
};

it('does not put old rates back when the admin changed them meanwhile', async () => {
  const user = userEvent.setup();
  const queryClient = new QueryClient();
  api.mockResolvedValue({ shop });
  render(
    <QueryClientProvider client={queryClient}>
      <SettingsPage />
    </QueryClientProvider>,
  );
  const minutes = await screen.findByLabelText('Average minutes per order');
  await user.clear(minutes);
  await user.type(minutes, '5');
  const pricing = { bwPerPagePaise: 300, colorPerPagePaise: 1000 };
  act(() => queryClient.setQueryData(['shop'], { ...shop, pricing }));
  await user.click(screen.getByRole('button', { name: 'Save settings' }));

  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/shop', expect.objectContaining({ method: 'PATCH' })),
  );
  const { body } = api.mock.calls.find(([, options]) => options?.method === 'PATCH')[1];
  expect(body).toMatchObject({ avgMinutesPerOrder: 5, pricing });
});
