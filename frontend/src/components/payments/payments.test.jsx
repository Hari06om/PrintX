import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import AdminPaymentsPage from '../../pages/admin/AdminPaymentsPage.jsx';
import PaymentsPage from '../../pages/shop/PaymentsPage.jsx';
import { api } from '../../services/api.js';
import { openCheckout } from '../../services/razorpay.js';
import { MyOrdersPage } from '../../pages/student/MyOrdersPage.jsx';
import { PaymentsPage as MyPaymentsPage } from '../../pages/student/PaymentsPage.jsx';
import { ConfirmCollection } from '../shop/ConfirmCollection.jsx';
import { PayOnline } from './PayOnline.jsx';

vi.mock('../../services/api.js', () => ({ api: vi.fn() }));
vi.mock('../../services/razorpay.js', () => ({ openCheckout: vi.fn() }));
vi.mock('../../context/auth.js', () => ({
  useAuth: () => ({ user: { name: 'Asha', email: 'a@test.dev' } }),
}));
vi.mock('../../utils/notify.js', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const payment = {
  id: 'p1',
  orderId: 'o1',
  tokenNumber: 7,
  studentName: 'Asha',
  shop: { id: 's1', name: 'Library' },
  shopkeepers: ['Meera'],
  amountPaise: 500,
  status: 'successful',
  method: 'upi',
  transactionId: 'pay_123',
  razorpayOrderId: 'order_123',
  transactionDate: '2026-12-01T10:00:00Z',
};
const summary = {
  receivedPaise: 12500,
  refundedPaise: 0,
  successful: 4,
  pending: 1,
  failed: 2,
  refunded: 0,
};
const listed = {
  id: 'o1',
  tokenNumber: 7,
  status: 'pending',
  fileName: 'notes.pdf',
  shop: { name: 'Library' },
  pageCount: 4,
  copies: 2,
  options: { colorMode: 'bw', sides: 'single' },
  totalPricePaise: 500,
  createdAt: '2026-12-01T10:00:00Z',
};
const myOrders = [
  { ...listed, paymentStatus: 'unpaid', paymentAttempt: 'failed', canPayOnline: true },
  { ...listed, id: 'o2', tokenNumber: 8, paymentStatus: 'paid', paidAt: '2026-12-01T11:00:00Z' },
];
let payments;
let outcome;
beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close() {
    this.open = false;
  };
  payments = [payment];
  outcome = 'successful';
  openCheckout.mockReset();
  api.mockReset();
  api.mockImplementation(async (path) => {
    if (path.startsWith('/orders/my')) {
      return { orders: path.includes('active') ? myOrders : [], page: 1, hasMore: false };
    }
    if (path.endsWith('/payment')) return { checkout: { razorpayOrderId: 'order_123' } };
    if (path.startsWith('/orders/')) return { paymentStatus: outcome };
    if (path.includes('/summary')) return { summary };
    if (path === '/admin/shops') {
      return { shops: [{ id: 's1', name: 'Library', shopkeepers: [{ id: 'k1', name: 'Meera' }] }] };
    }
    return { payments, page: 1, hasMore: false };
  });
});
afterEach(cleanup);

const show = (page) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
const order = { id: 'o1', tokenNumber: 7, totalPricePaise: 500, canPayOnline: true };
const called = (path) => api.mock.calls.find(([p]) => p === path);

it('sends the answer of the checkout to the server', async () => {
  const answer = { razorpayPaymentId: 'pay_123', signature: 'abc' };
  openCheckout.mockResolvedValue(answer);
  show(<PayOnline order={order} />);
  await userEvent.click(screen.getByRole('button', { name: 'Pay now, ₹5' }));
  await vi.waitFor(() =>
    expect(called('/orders/o1/payment/verify')[1]).toEqual({ method: 'POST', body: answer }),
  );
});

it('asks the server what happened when the window was closed', async () => {
  outcome = 'failed';
  openCheckout.mockResolvedValue(null);
  show(<PayOnline order={order} />);
  await userEvent.click(screen.getByRole('button', { name: 'Pay now, ₹5' }));
  expect(await screen.findByText(/did not go through/)).toBeTruthy();
  expect(called('/orders/o1/payment/check')).toBeTruthy();
  expect(called('/orders/o1/payment/verify')).toBeUndefined();
});

it('offers nothing when online payment is not possible', () => {
  const { container } = show(<PayOnline order={{ ...order, canPayOnline: false }} />);
  expect(container.textContent).toBe('');
});

it('shows a shop its totals, transactions and details', async () => {
  show(<PaymentsPage />);
  expect(await screen.findByText('₹125')).toBeTruthy();
  await userEvent.click(await screen.findByRole('button', { name: /Details of the payment/ }));
  expect(screen.getByText('order_123')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'View receipt' }).getAttribute('href')).toBe(
    '/orders/o1/receipt',
  );
});

it('shows empty and error states', async () => {
  payments = [];
  show(<PaymentsPage />);
  expect(await screen.findByText('No online payments match.')).toBeTruthy();
  cleanup();
  api.mockRejectedValue(new Error('No connection'));
  show(<PaymentsPage />);
  await vi.waitFor(() => expect(screen.getAllByText('No connection')).toHaveLength(2));
});

it('lets the admin filter by shopkeeper', async () => {
  show(<AdminPaymentsPage />);
  await screen.findByRole('option', { name: 'Meera, Library' });
  await userEvent.selectOptions(screen.getByLabelText('Shopkeeper'), 'k1');
  await vi.waitFor(() =>
    expect(api.mock.calls.some(([p]) => p.includes('shopkeeperId=k1'))).toBe(true),
  );
  expect(await screen.findByText(/Library ·/)).toBeTruthy();
});

it('tells the shopkeeper to take no money for a paid order', () => {
  const paid = {
    ...order,
    paymentStatus: 'paid',
    paymentMethod: 'online',
    pageCount: 1,
    copies: 1,
    options: {},
  };
  show(<ConfirmCollection order={paid} />);
  expect(screen.getByText(/Take no money/)).toBeTruthy();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('puts orders to pay first in My orders, with a way to try again', async () => {
  show(<MyOrdersPage />);
  expect(await screen.findByRole('heading', { name: 'To pay' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /Try payment again, ₹5/ })).toHaveLength(1);
  expect(screen.getByText('Payment failed')).toBeTruthy();
  expect(screen.getByText('Paid')).toBeTruthy();
  expect(screen.getAllByText(/4 × 2 pages · B\/W, single-sided/)).toHaveLength(2);
});

it('shows students their own history with a receipt', async () => {
  show(<MyPaymentsPage />);
  expect(await screen.findByText('Total paid online')).toBeTruthy();
  await userEvent.click(await screen.findByRole('button', { name: /Details of the payment/ }));
  expect(screen.getByRole('link', { name: 'View receipt' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'View order' }).getAttribute('href')).toBe('/orders/o1');
  expect(called('/admin/payments')).toBeUndefined();
});

it('says so when online payment is switched off', () => {
  show(<PayOnline order={{ ...order, canPayOnline: false, onlinePaymentOff: true }} />);
  expect(screen.getByText(/not switched on yet/)).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});
