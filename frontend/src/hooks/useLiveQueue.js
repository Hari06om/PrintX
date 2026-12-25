import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { BACKEND_URL } from '../config/api.js';
import { notifySuccess } from '../utils/notify.js';

/** Socket events only say "something changed". The data always comes from the API. */
export function useLiveQueue(user) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const { id, role } = user;

  useEffect(() => {
    const socket = io(BACKEND_URL || undefined, { withCredentials: true });
    const refresh = (...keys) =>
      keys.forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));

    socket.on('connect', () => {
      // first connect AND reconnect, which covers missed events
      setConnected(true);
      refresh('shops', 'orders', 'shop', 'shop-queue');
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('shop:changed', () => refresh('shops', 'orders', 'shop'));
    socket.on('order:changed', ({ status, tokenNumber }) => {
      refresh('orders', 'shop-queue');
      if (role === 'student' && status === 'ready') {
        notifySuccess(`Token ${tokenNumber} is ready to collect.`);
      }
    });
    return () => socket.disconnect();
  }, [id, role, queryClient]);

  return connected;
}
