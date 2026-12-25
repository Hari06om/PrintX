/**
 * The only place that knows where the backend is. Without VITE_API_URL, development uses the
 * local backend and a production build uses the address it was opened from.
 */
const fallback = import.meta.env.DEV ? 'http://localhost:4000' : '';

export const BACKEND_URL = (import.meta.env.VITE_API_URL || fallback).replace(/\/+$/, '');
export const API_URL = `${BACKEND_URL}/api`;

/** Makes a link from the API absolute. Links that are already absolute stay as they are. */
export const backendLink = (url) => new URL(url, BACKEND_URL || window.location.origin).href;
