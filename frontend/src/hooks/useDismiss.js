import { useEffect } from 'react';

/** Closes an open menu on Escape or a click elsewhere. Escape returns focus to its button. */
export function useDismiss(open, close, ref) {
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !ref.current.contains(e.target) && close();
    const escape = (e) => {
      if (e.key !== 'Escape') return;
      close();
      ref.current.querySelector('[aria-expanded]')?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open, close, ref]);
}
