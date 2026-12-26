import { useForm } from 'react-hook-form';
import { useUpdateStatus } from '../../hooks/useShopQueue.js';
import { notifyError, notifySuccess } from '../../utils/notify.js';
import { Button } from '../ui/Button.jsx';
import { Field } from '../ui/Field.jsx';
import { Modal, ModalActions } from '../ui/Modal.jsx';
import { inputClass } from '../ui/styles.js';

const QUICK = ['File will not print', 'Printer is out of order', 'Out of paper or ink'];

export function RejectModal({ order, onClose }) {
  const update = useUpdateStatus();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({ defaultValues: { reason: '' } });

  const reject = ({ reason }) =>
    update.mutate(
      { id: order.id, status: 'rejected', reason },
      {
        onSuccess: () => notifySuccess(`Token ${order.tokenNumber} was rejected.`),
        onError: notifyError,
        onSettled: onClose,
      },
    );

  return (
    <Modal title={`Reject token ${order.tokenNumber}?`} onClose={onClose} busy={update.isPending}>
      <p className="mb-4">The student sees this reason, and the file is deleted.</p>
      <form onSubmit={handleSubmit(reject)} noValidate>
        <div className="mb-4 flex flex-wrap gap-2">
          {QUICK.map((reason) => (
            <button
              key={reason}
              type="button"
              onClick={() => setValue('reason', reason, { shouldValidate: true })}
              className="min-h-11 rounded-full bg-input px-4 text-sm font-medium text-on-input hover:bg-brand-soft hover:text-ink"
            >
              {reason}
            </button>
          ))}
        </div>
        <Field label="Reason" error={errors.reason?.message}>
          {(field) => (
            <textarea
              rows={3}
              maxLength={200}
              className={`${inputClass} min-h-25`}
              {...field}
              {...register('reason', {
                validate: (v) => v.trim().length >= 3 || 'Give a reason of at least 3 characters.',
              })}
            />
          )}
        </Field>
        <ModalActions>
          <Button variant="secondary" onClick={onClose} disabled={update.isPending}>
            Go back
          </Button>
          <Button type="submit" variant="danger" busy={update.isPending}>
            Reject order
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
