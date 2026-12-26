import { Toaster } from 'sonner';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';

/** Bottom centre on phones, top right on desktop. */
export function Notifications() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  return (
    <Toaster
      position={isPhone ? 'bottom-center' : 'top-right'}
      mobileOffset={{ bottom: 144, left: 16, right: 16 }} // above the tabs and the main button
      toastOptions={{
        style: {
          background: 'var(--color-surface)',
          color: 'var(--color-ink)',
          borderColor: 'var(--color-line)',
          fontFamily: 'inherit',
          fontSize: 14,
          borderRadius: 20,
        },
      }}
      className="no-print"
    />
  );
}
