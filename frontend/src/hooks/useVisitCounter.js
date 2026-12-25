import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { api } from '../services/api.js';
import { useConsent } from '../utils/consent.js';

const withoutIds = (path) => path.replace(/[a-f\d]{24}/gi, ':id');

/** Counts page views, only after a yes. It sends the kind of page, never an id or a name. */
export function useVisitCounter() {
  const { pathname } = useLocation();
  const allowed = useConsent() === 'yes';
  const last = useRef(null);
  useEffect(() => {
    if (!allowed || last.current === pathname) return;
    last.current = pathname;
    api('/visits', { method: 'POST', body: { page: withoutIds(pathname) } }).catch(() => {});
  }, [allowed, pathname]);
}
