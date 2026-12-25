import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveInterval } from '../context/live.js';
import { api, uploadOrder } from '../services/api.js';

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
