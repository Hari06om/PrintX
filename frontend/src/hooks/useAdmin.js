import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '../services/api.js';

export function useAdminShops() {
  return useQuery({
    queryKey: ['shops', 'admin'],
    queryFn: () => api('/admin/shops').then((r) => r.shops),
  });
}

export const useShopRequests = () =>
  useQuery({
    queryKey: ['shops', 'requests'], // refreshed together with the shop list
    queryFn: () => api('/admin/shop-requests').then((r) => r.requests),
    refetchInterval: 60_000,
  });

export const useVisits = () =>
  useQuery({
    queryKey: ['visits'],
    queryFn: () => api('/admin/visits').then((r) => r.visits),
  });

const toQuery = (filters) =>
  new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();

function useAdminList(name, filters) {
  const query = toQuery(filters);
  return useInfiniteQuery({
    queryKey: [name, 'admin', query],
    queryFn: ({ pageParam }) => api(`/admin/${name}?${query}&page=${pageParam}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    select: (data) => data.pages.flatMap((p) => p[name]),
    placeholderData: keepPreviousData,
  });
}
/** filters: { q, role, blocked } */
export const useUsers = (filters) => useAdminList('users', filters);
/** filters: { from, to, shopId, status, payment, q } */
export const useAdminOrders = (filters) => useAdminList('orders', filters);

export function useOrderSummary(period) {
  const query = toQuery(period);
  return useQuery({
    queryKey: ['orders', 'admin', 'summary', query],
    queryFn: () => api(`/admin/orders/summary?${query}`).then((r) => r.summary),
    placeholderData: keepPreviousData,
  });
}

function useAdminMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all(['shops', 'users'].map((k) => queryClient.invalidateQueries({ queryKey: [k] }))),
  });
}

export const useAddShop = () =>
  useAdminMutation((body) => api('/admin/shops', { method: 'POST', body }));
export const useUpdateAnyShop = () =>
  useAdminMutation(({ id, ...body }) => api(`/admin/shops/${id}`, { method: 'PATCH', body }));
export const useMoveShopkeeper = () =>
  useAdminMutation(({ id, shopId }) =>
    api(`/admin/shopkeepers/${id}/shop`, { method: 'PATCH', body: { shopId } }),
  );
/** 'active', 'suspended' (blocked) or 'deactivated' (removed from the shop) */
export const useSetAccountStatus = () =>
  useAdminMutation(({ id, status }) =>
    api(`/admin/users/${id}/status`, { method: 'PATCH', body: { status } }),
  );
export const useAddShopkeeper = () =>
  useAdminMutation((body) => api('/admin/shopkeepers', { method: 'POST', body }));
export const useResetPassword = () =>
  useAdminMutation((id) => api(`/admin/shopkeepers/${id}/reset-password`, { method: 'POST' }));
/** `decision` is 'approve' or 'decline'. */
export const useDecideRequest = () =>
  useAdminMutation(({ id, decision }) =>
    api(`/admin/shop-requests/${id}/${decision}`, { method: 'POST' }),
  );
