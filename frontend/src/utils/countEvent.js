import { api } from '../services/api.js';
import { countingAllowed } from './consent.js';

/** Adds one to `signup_click` or `signup_done`, only after a yes. It never fails or waits. */
export function countEvent(event) {
  if (!countingAllowed()) return;
  api('/visits', { method: 'POST', body: { event } }).catch(() => {});
}
