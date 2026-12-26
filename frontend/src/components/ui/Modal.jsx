import { useId, useLayoutEffect, useRef } from 'react';
import { Button } from './Button.jsx';

/** The native dialog traps focus, closes with Escape and returns focus to its button. */
export function Modal({ title, onClose, busy = false, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // React removes the dialog, not the browser
        if (!busy) onClose();
      }}
      className="m-auto w-[calc(100%-32px)] max-w-md rounded-card panel-paper p-6 text-body sm:p-10 backdrop:bg-black/50"
    >
      <h2 id={titleId} className="mb-3 text-title font-bold text-ink">
        {title}
      </h2>
      {children}
    </dialog>
  );
}

export function ConfirmModal({
  title,
  children,
  confirmLabel,
  confirmVariant = 'danger',
  cancelLabel,
  busy,
  onConfirm,
  onClose,
}) {
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <div className="text-body">{children}</div>
      <ModalActions>
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button variant={confirmVariant} onClick={onConfirm} busy={busy}>
          {confirmLabel}
        </Button>
      </ModalActions>
    </Modal>
  );
}

export const ModalActions = ({ children }) => (
  <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{children}</div>
);
