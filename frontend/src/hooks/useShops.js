import { useQuery } from '@tanstack/react-query';
import { useLiveInterval } from '../context/live.js';
import { api } from '../services/api.js';

export function useShops() {
  return useQuery({
    queryKey: ['shops'],
    queryFn: () => api('/shops').then((r) => r.shops),
    refetchInterval: useLiveInterval(),
  });
}

export function useShop(id) {
  return useQuery({
    queryKey: ['shops', id],
    queryFn: () => api(`/shops/${id}`).then((r) => r.shop),
    refetchInterval: useLiveInterval(),
  });
}
