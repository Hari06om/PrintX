import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

function useAdminMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['shops'] }),
  });
}

export const useAddShop = () =>
  useAdminMutation((body) => api('/admin/shops', { method: 'POST', body }));
export const useAddShopkeeper = () =>
  useAdminMutation((body) => api('/admin/shopkeepers', { method: 'POST', body }));
export const useResetPassword = () =>
  useAdminMutation((id) => api(`/admin/shopkeepers/${id}/reset-password`, { method: 'POST' }));
/** `decision` is 'approve' or 'decline'. */
export const useDecideRequest = () =>
  useAdminMutation(({ id, decision }) =>
    api(`/admin/shop-requests/${id}/${decision}`, { method: 'POST' }),
  );
