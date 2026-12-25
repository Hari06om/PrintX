import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useLiveInterval } from '../context/live.js';
import { API_URL } from '../config/api.js';
import { api } from '../services/api.js';
import { ENDED } from '../utils/statusMeta.js';

export function useOwnShop() {
  return useQuery({
    queryKey: ['shop'],
    queryFn: () => api('/shop').then((r) => r.shop),
    refetchInterval: useLiveInterval(),
  });
}

export function useUpdateShop() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes) => api('/shop', { method: 'PATCH', body: changes }).then((r) => r.shop),
    onSuccess: (shop) => queryClient.setQueryData(['shop'], shop),
  });
}

/** filters: { status, q, from, to } */
export function useShopOrders(filters) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  return useInfiniteQuery({
    queryKey: ['shop-queue', query],
    queryFn: ({ pageParam }) => api(`/shop/orders?${query}&page=${pageParam}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    select: (data) => ({
      orders: data.pages.flatMap((p) => p.orders),
      counts: data.pages[0].counts,
    }),
    placeholderData: keepPreviousData,
    refetchInterval: useLiveInterval(),
  });
}

export function useUpdateStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => api(`/shop/orders/${id}/status`, { method: 'PATCH', body }),
    onSettled: () =>
      Promise.all(
        ['shop-queue', 'orders', 'shop'].map((k) =>
          queryClient.invalidateQueries({ queryKey: [k] }),
        ),
      ),
  });
}

/** Finds a Ready order from a scanned code or a typed token. Neither one collects it. */
export function useFindForCollection() {
  return useMutation({
    mutationFn: async ({ code, token }) => {
      if (code) {
        const { order } = await api('/shop/orders/verify-qr', { method: 'POST', body: { code } });
        return order;
      }
      const { orders } = await api(`/shop/orders?token=${encodeURIComponent(token)}`);
      return orders[0] ?? null;
    },
  });
}

/**
 * Opens the tab during the click, so pop-up blockers allow it. The order is asked for first, so
 * most problems show as a message here and not as a bare error in the new tab.
 */
export function useOpenFile() {
  return useMutation({
    mutationFn: async (orderId) => {
      const tab = window.open('', '_blank');
      try {
        const { order } = await api(`/orders/${orderId}`);
        if (ENDED.includes(order.status)) throw new Error('The file was deleted with the order.');
        if (!tab) throw new Error('Allow pop-ups for this site to open files.');
        tab.opener = null;
        tab.location.replace(`${API_URL}/orders/${orderId}/file`);
      } catch (err) {
        tab?.close();
        throw err;
      }
    },
  });
}
