import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { BACKEND_URL } from '../config/api.js';
import { notifySuccess } from '../utils/notify.js';

const RETRY_MS = 5000;

/** Socket events only say "something changed". The data always comes from the API. */
export function useLiveQueue(user) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const { id, role } = user;

  useEffect(() => {
    const socket = io(BACKEND_URL || undefined, { withCredentials: true });
    let timer;
    // Socket.IO comes back by itself after a network problem, but not after the server closed or
    // refused the connection, for example when the password was changed in another tab.
    const retry = () => {
      clearTimeout(timer);
      timer = setTimeout(() => socket.connect(), RETRY_MS);
    };
    const refresh = (...keys) =>
      keys.forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));

    socket.on('connect', () => {
      // first connect AND reconnect, which covers missed events
      setConnected(true);
      refresh('shops', 'orders', 'shop', 'shop-queue', 'payments');
    });
    socket.on('disconnect', (reason) => {
      setConnected(false);
      if (reason === 'io server disconnect') retry();
    });
    socket.on('connect_error', () => {
      if (!socket.active) retry();
    });
    socket.on('shop:changed', () => refresh('shops', 'orders', 'shop'));
    socket.on('order:changed', ({ status, tokenNumber }) => {
      refresh('orders', 'shop-queue', 'payments');
      if (role === 'student' && status === 'ready') {
        notifySuccess(`Token ${tokenNumber} is ready to collect.`);
      }
    });
    return () => {
      clearTimeout(timer);
      socket.disconnect();
    };
  }, [id, role, queryClient]);

  return connected;
}
