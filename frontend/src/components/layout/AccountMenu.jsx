import { ChevronDown, CreditCard, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../context/auth.js';
import { useDismiss } from '../../hooks/useDismiss.js';
import { notifyError } from '../../utils/notify.js';
import { ThemeToggle } from './ThemeToggle.jsx';

const item =
  'flex min-h-11 w-full items-center gap-3 rounded-control px-4 text-left hover:bg-brand-soft';

export function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 max-w-full items-center gap-3 rounded-control bg-brand py-1 pr-1.5 pl-5 text-sm font-medium text-on-brand hover:bg-brand-strong"
      >
        <span className="max-w-28 min-w-0 truncate">{user.name.split(' ')[0]}</span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-on-brand/25">
          <ChevronDown className="size-4" aria-hidden="true" />
        </span>
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-68 rounded-card panel p-3 text-body shadow-xl">
          <p className="truncate px-4 py-2 text-sm text-muted">{user.email}</p>
          <ThemeToggle className={item} />
          {user.role === 'student' && (
            <Link to="/payments" className={item} onClick={close}>
              <CreditCard className="size-5" aria-hidden="true" /> Payment history
            </Link>
          )}
          <Link to="/password" className={item}>
            <KeyRound className="size-5" aria-hidden="true" /> Change password
          </Link>
          <Link to="/privacy" className={item}>
            <ShieldCheck className="size-5" aria-hidden="true" /> Privacy and terms
          </Link>
          <button type="button" className={item} onClick={() => logout().catch(notifyError)}>
            <LogOut className="size-5" aria-hidden="true" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
