import { ChevronDown, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../context/auth.js';
import { notifyError } from '../../utils/notify.js';
import { ThemeToggle } from './ThemeToggle.jsx';

const item =
  'flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left hover:bg-brand-soft';

export function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !ref.current.contains(e.target) && setOpen(false);
    const escape = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-1 rounded-control px-2 font-semibold text-ink hover:bg-brand-soft"
      >
        <span className="max-w-32 truncate">{user.name.split(' ')[0]}</span>
        <ChevronDown className="size-4" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-64 rounded-card border border-line bg-surface p-2 text-body">
          <p className="truncate px-3 py-2 text-sm text-muted">{user.email}</p>
          <ThemeToggle className={item} />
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
