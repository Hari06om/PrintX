import { useEffect } from 'react';

/** Names the browser tab. */
export function usePageMeta(title) {
  useEffect(() => {
    document.title = `${title} · PrintX`;
  }, [title]);
}
