import { Copy } from 'lucide-react';
import { useForm } from 'react-hook-form';
import {
  useAddShop,
  useAddShopkeeper,
  useResetPassword,
  useUpdateAnyShop,
} from '../../hooks/useAdmin.js';
import { useServerErrors } from '../../hooks/useServerErrors.js';
import { rupeesToPaise } from '../../utils/format.js';
import { notifyError, notifySuccess } from '../../utils/notify.js';
import { emailRules, rateRules, textRules, wholeNumber } from '../../utils/rules.js';
import { Button } from '../ui/Button.jsx';
import { EmailInput } from '../ui/EmailInput.jsx';
import { Input } from '../ui/Field.jsx';
import { ConfirmModal, Modal, ModalActions } from '../ui/Modal.jsx';

const SHOP_FIELDS = ['name', 'location'];
const KEEPER_FIELDS = ['name', 'email'];

function FormActions({ busy, onClose, label }) {
  return (
    <ModalActions>
      <Button variant="secondary" onClick={onClose} disabled={busy}>
        Go back
      </Button>
      <Button type="submit" busy={busy}>
        {label}
      </Button>
    </ModalActions>
  );
}

const toShopForm = (shop) => ({
  name: shop?.name ?? '',
  location: shop?.location ?? '',
  limit: String(shop?.maxWaitingOrders ?? 20),
  bw: String((shop?.pricing.bwPerPagePaise ?? 200) / 100),
  color: String((shop?.pricing.colorPerPagePaise ?? 1000) / 100),
});

/** Adds a shop, or edits the one it is given. */
export function ShopModal({ shop, onClose }) {
  const add = useAddShop();
  const update = useUpdateAnyShop();
  const saving = shop ? update : add;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: toShopForm(shop) });
  const showErrors = useServerErrors(setError, SHOP_FIELDS);
  const save = (v) =>
    saving.mutate(
      {
        ...(shop && { id: shop.id }),
        name: v.name,
        location: v.location,
        maxWaitingOrders: Number(v.limit),
        pricing: { bwPerPagePaise: rupeesToPaise(v.bw), colorPerPagePaise: rupeesToPaise(v.color) },
      },
      {
        onSuccess: ({ shop: saved }) => {
          notifySuccess(
            shop ? `${saved.name} was saved.` : `${saved.name} was added. Add a shopkeeper next.`,
          );
          onClose();
        },
        onError: showErrors,
      },
    );
  return (
    <Modal
      title={shop ? `Edit ${shop.name}` : 'Add shop'}
      onClose={onClose}
      busy={saving.isPending}
    >
      <form onSubmit={handleSubmit(save)} noValidate className="grid gap-4">
        <Input
          label="Shop name"
          error={errors.name?.message}
          {...register('name', textRules(80))}
        />
        <Input
          label="Location"
          error={errors.location?.message}
          {...register('location', textRules(120))}
        />
        <Input
          label="Waiting limit"
          inputMode="numeric"
          error={errors.limit?.message}
          {...register('limit', wholeNumber(1, 200))}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="B/W, ₹ per page"
            inputMode="decimal"
            error={errors.bw?.message}
            {...register('bw', rateRules)}
          />
          <Input
            label="Colour, ₹ per page"
            inputMode="decimal"
            error={errors.color?.message}
            {...register('color', rateRules)}
          />
        </div>
        {shop && <p className="text-sm text-muted">New rates apply to new orders only.</p>}
        <FormActions
          busy={saving.isPending}
          onClose={onClose}
          label={shop ? 'Save shop' : 'Add shop'}
        />
      </form>
    </Modal>
  );
}

export function AddShopkeeperModal({ shop, onClose, onCreated }) {
  const add = useAddShopkeeper();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { name: '', email: '' } });
  const showErrors = useServerErrors(setError, KEEPER_FIELDS);
  const save = (v) =>
    add.mutate(
      { ...v, shopId: shop.id },
      {
        onSuccess: onCreated,
        onError: (err) =>
          err.code === 'EMAIL_TAKEN'
            ? setError('email', { message: 'An account with this email exists.' })
            : showErrors(err),
      },
    );
  return (
    <Modal title={`Add shopkeeper to ${shop.name}`} onClose={onClose} busy={add.isPending}>
      <form onSubmit={handleSubmit(save)} noValidate className="grid gap-4">
        <Input label="Name" error={errors.name?.message} {...register('name', textRules(60))} />
        <EmailInput
          error={errors.email?.message}
          {...register('email', { ...emailRules, required: 'Enter an email.' })}
        />
        <FormActions busy={add.isPending} onClose={onClose} label="Create account" />
      </form>
    </Modal>
  );
}

export function ResetPasswordModal({ keeper, onClose, onReset }) {
  const reset = useResetPassword();
  return (
    <ConfirmModal
      title={`Reset the password of ${keeper.name}?`}
      confirmLabel="Reset password"
      cancelLabel="Go back"
      busy={reset.isPending}
      onClose={onClose}
      onConfirm={() => reset.mutate(keeper.id, { onSuccess: onReset, onError: notifyError })}
    >
      The old password stops working. You get a new temporary one to pass on.
    </ConfirmModal>
  );
}

export function TemporaryPasswordModal({ keeper, password, onClose }) {
  const copy = () =>
    navigator.clipboard.writeText(password).then(
      () => notifySuccess('Password copied.'),
      () => notifyError('Copying is blocked. Select the password instead.'),
    );
  return (
    <Modal title="Temporary password" onClose={onClose}>
      <p>
        Give this to {keeper.name} ({keeper.email}). It is shown only now, and they choose their own
        at the first login.
      </p>
      <p className="my-4 rounded-tile bg-mint p-4 text-center font-mono text-section font-bold text-black select-all">
        {password}
      </p>
      <ModalActions>
        <Button variant="secondary" onClick={copy}>
          <Copy className="size-4" aria-hidden="true" /> Copy
        </Button>
        <Button onClick={onClose}>Done</Button>
      </ModalActions>
    </Modal>
  );
}
