import { useState } from 'react';
import { useMoveShopkeeper, useSetAccountStatus, useUpdateAnyShop } from '../../hooks/useAdmin.js';
import { notifyError, notifySuccess } from '../../utils/notify.js';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Field.jsx';
import { ConfirmModal, Modal, ModalActions } from '../ui/Modal.jsx';

/** Closes a shop, or lets its shopkeepers open it again. */
export function CloseShopModal({ shop, onClose }) {
  const update = useUpdateAnyShop();
  const closing = !shop.closedByAdmin;
  const done = closing ? `${shop.name} is closed.` : `The shopkeepers can open ${shop.name} again.`;
  return (
    <ConfirmModal
      title={closing ? `Close ${shop.name}?` : `Allow ${shop.name} to open?`}
      confirmLabel={closing ? 'Close shop' : 'Allow opening'}
      confirmVariant={closing ? 'danger' : 'primary'}
      cancelLabel="Go back"
      busy={update.isPending}
      onClose={onClose}
      onConfirm={() =>
        update.mutate(
          { id: shop.id, closedByAdmin: closing },
          { onSuccess: () => notifySuccess(done), onError: notifyError, onSettled: onClose },
        )
      }
    >
      {closing
        ? 'It takes no new orders, and its shopkeepers cannot open it. Orders already in the queue can still be finished, and all records stay.'
        : 'It stays closed until one of its shopkeepers opens it.'}
    </ConfirmModal>
  );
}

/** Moves a shopkeeper to another shop, or takes them out of this one. */
export function ManageKeeperModal({ keeper, shops, onClose }) {
  const [shopId, setShopId] = useState(keeper.shopId);
  const [removing, setRemoving] = useState(false);
  const move = useMoveShopkeeper();
  const nameOf = (id) => shops.find((shop) => shop.id === id)?.name;
  if (removing) {
    return (
      <AccountStatusModal
        user={{ ...keeper, shopName: nameOf(keeper.shopId) }}
        status="deactivated"
        onClose={onClose}
      />
    );
  }
  return (
    <Modal title={keeper.name} onClose={onClose} busy={move.isPending}>
      <Select
        label="Shop"
        help="After a move they log in again and see only the new shop."
        value={shopId}
        onChange={(e) => setShopId(e.target.value)}
        options={shops.map((shop) => [shop.id, shop.name])}
      />
      <ModalActions>
        <Button variant="danger" onClick={() => setRemoving(true)} disabled={move.isPending}>
          Remove
        </Button>
        <Button
          busy={move.isPending}
          disabled={shopId === keeper.shopId}
          onClick={() =>
            move.mutate(
              { id: keeper.id, shopId },
              {
                onSuccess: () => notifySuccess(`${keeper.name} now works at ${nameOf(shopId)}.`),
                onError: notifyError,
                onSettled: onClose,
              },
            )
          }
        >
          Move
        </Button>
      </ModalActions>
    </Modal>
  );
}

const TEXT = {
  suspended: {
    title: (name) => `Block ${name}?`,
    button: 'Block',
    done: (name) => `${name} is blocked.`,
    body: () => 'They are logged out at once and cannot log in. Their orders and payments stay.',
  },
  deactivated: {
    title: (name) => `Remove ${name}?`,
    button: 'Remove',
    done: (name) => `${name} was removed.`,
    body: (shop) =>
      `They are logged out at once and lose access to ${shop}. The shop keeps its orders. You can bring them back under People.`,
  },
  active: {
    title: (name) => `Unblock ${name}?`,
    button: 'Unblock',
    done: (name) => `${name} can log in again.`,
    body: (shop) => `They can log in again${shop ? ` and work at ${shop}` : ''}.`,
  },
};

/** user: { id, name, shopName? }, status: what the account becomes */
export function AccountStatusModal({ user, status, onClose }) {
  const change = useSetAccountStatus();
  const text = TEXT[status];
  return (
    <ConfirmModal
      title={text.title(user.name)}
      confirmLabel={text.button}
      confirmVariant={status === 'active' ? 'primary' : 'danger'}
      cancelLabel="Go back"
      busy={change.isPending}
      onClose={onClose}
      onConfirm={() =>
        change.mutate(
          { id: user.id, status },
          {
            onSuccess: () => notifySuccess(text.done(user.name)),
            onError: notifyError,
            onSettled: onClose,
          },
        )
      }
    >
      {text.body(user.shopName)}
    </ConfirmModal>
  );
}
