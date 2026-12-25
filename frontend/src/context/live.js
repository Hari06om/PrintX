import { createContext, use } from 'react';

/** True while the socket is connected. */
export const LiveContext = createContext(false);
export const useLive = () => use(LiveContext);

/** Queries refetch every 15 seconds only while the socket is down. */
export const useLiveInterval = () => (useLive() ? false : 15_000);
