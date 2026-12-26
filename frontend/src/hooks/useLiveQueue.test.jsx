import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { io } from 'socket.io-client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useLiveQueue } from './useLiveQueue.js';

vi.mock('socket.io-client', () => ({ io: vi.fn() }));

let handlers;
let socket;
beforeEach(() => {
  vi.useFakeTimers();
  handlers = {};
  socket = {
    active: true,
    on: (name, handler) => (handlers[name] = handler),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  io.mockReturnValue(socket);
});
afterEach(() => vi.useRealTimers());

const start = () =>
  renderHook(() => useLiveQueue({ id: 'u1', role: 'student' }), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    ),
  });

// Socket.IO reconnects by itself after a network problem, but not in these two cases.
it.each([
  ['the server closed the connection', () => handlers.disconnect('io server disconnect')],
  [
    'the server refused the connection',
    () => {
      socket.active = false;
      handlers.connect_error?.(new Error('UNAUTHENTICATED'));
    },
  ],
])('connects again after %s', (_name, happen) => {
  const { unmount } = start();
  act(happen);
  vi.advanceTimersByTime(10_000);
  expect(socket.connect).toHaveBeenCalledTimes(1);

  act(happen);
  unmount();
  vi.advanceTimersByTime(60_000);
  expect(socket.connect).toHaveBeenCalledTimes(1); // not after leaving the page
});

it('leaves a lost network to Socket.IO', () => {
  start();
  act(() => handlers.disconnect('transport close'));
  vi.advanceTimersByTime(60_000);
  expect(socket.connect).not.toHaveBeenCalled();
});
