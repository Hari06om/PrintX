import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useAuth } from '../context/auth.js';
import { useLiveInterval } from '../context/live.js';
import { api } from '../services/api.js';
import { openCheckout } from '../services/razorpay.js';
import { notifyError, notifySuccess } from '../utils/notify.js';

/** Returns 'successful', 'failed', 'pending' or 'refunded', always as the server sees it. */
export function usePayOnline(order) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const post = (step = '', body) =>
    api(`/orders/${order.id}/payment${step}`, { method: 'POST', body });
  return useMutation({
    mutationFn: async () => {
      const { checkout } = await post();
      const answer = await openCheckout(checkout, {
        description: `Print order, token ${order.tokenNumber}`,
        name: user.name,
        email: user.email,
      });
      // A closed window can still hide a payment, so the server asks Razorpay.
      const result = answer ? await post('/verify', answer) : await post('/check');
      return result.paymentStatus;
    },
    // Here and not at the button, because the button is gone once the order is paid.
    onSuccess: (status) => {
      if (status === 'successful') notifySuccess('Payment received.');
    },
    onError: notifyError,
    onSettled: () =>
      ['orders', 'payments'].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] })),
  });
}

const toQuery = (filters) =>
  new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();

// The server decides from the session whose payments these are.
const PATHS = { student: '/payments/my', shop: '/shop/payments', admin: '/admin/payments' };

/** area: 'student', 'shop' or 'admin' */
export function usePayments(area, filters) {
  const query = toQuery(filters);
  return useInfiniteQuery({
    queryKey: ['payments', area, query],
    queryFn: ({ pageParam }) => api(`${PATHS[area]}?${query}&page=${pageParam}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    select: (data) => data.pages.flatMap((p) => p.payments),
    placeholderData: keepPreviousData,
    refetchInterval: useLiveInterval(),
  });
}

export function usePaymentSummary(area, period) {
  const query = toQuery(period);
  return useQuery({
    queryKey: ['payments', area, 'summary', query],
    queryFn: () => api(`${PATHS[area]}/summary?${query}`).then((r) => r.summary),
    placeholderData: keepPreviousData,
    refetchInterval: useLiveInterval(),
  });
}
