import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveInterval } from '../context/live.js';
import { api, apiFile, orderFileUrl, uploadOrder } from '../services/api.js';
import { ENDED } from '../utils/statusMeta.js';

const REFRESH = ['orders', 'shops'];
function useRefresh() {
  const queryClient = useQueryClient();
  return () => REFRESH.forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
}

/** group: "active" or "past" */
export function useMyOrders(group) {
  return useInfiniteQuery({
    queryKey: ['orders', 'my', group],
    queryFn: ({ pageParam }) => api(`/orders/my?group=${group}&page=${pageParam}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    select: (data) => data.pages.flatMap((p) => p.orders),
    refetchInterval: useLiveInterval(),
  });
}

export function useOrder(id) {
  return useQuery({
    queryKey: ['orders', id],
    queryFn: () => api(`/orders/${id}`).then((r) => r.order),
    enabled: Boolean(id),
    refetchInterval: useLiveInterval(),
  });
}

export function useReceipt(id) {
  return useQuery({
    queryKey: ['orders', id, 'receipt'],
    queryFn: () => api(`/orders/${id}/receipt`).then((r) => r.receipt),
    refetchInterval: useLiveInterval(),
  });
}

export function usePlaceOrder() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input) => uploadOrder(input).then((r) => r.order),
    onSettled: refresh, // after a refusal too, so a full shop shows as full
  });
}

export function useCancelOrder(id) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => api(`/orders/${id}/cancel`, { method: 'PATCH' }),
    onSettled: refresh, // after a 409 the page shows the true state
  });
}

/**
 * Opens the tab during the click, so pop-up blockers allow it. The order is asked for first, so
 * most problems show as a message here and not as a bare error in the new tab.
 */
export function usePreviewFile() {
  return useMutation({
    mutationFn: async (orderId) => {
      const tab = window.open('', '_blank');
      try {
        const { order } = await api(`/orders/${orderId}`);
        if (ENDED.includes(order.status)) throw new Error('The file was deleted with the order.');
        if (!tab) throw new Error('Allow pop-ups for this site to open files.');
        tab.opener = null;
        tab.location.replace(orderFileUrl(orderId));
      } catch (err) {
        tab?.close();
        throw err;
      }
    },
  });
}

/** Saves the file under the name it was uploaded with. */
export function useDownloadFile() {
  return useMutation({
    mutationFn: async ({ id, fileName }) => {
      const url = URL.createObjectURL(await apiFile(`/orders/${id}/file?download=1`));
      const link = Object.assign(document.createElement('a'), { href: url, download: fileName });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000); // some browsers start saving late
    },
  });
}
