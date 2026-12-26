import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { ConfirmCollection } from '../../components/shop/ConfirmCollection.jsx';
import { QrScanner } from '../../components/shop/QrScanner.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { SkeletonList } from '../../components/ui/States.jsx';
import { useFindForCollection } from '../../hooks/useShopQueue.js';
import { formatDateTime } from '../../utils/format.js';
import { statusMeta } from '../../utils/statusMeta.js';

/** Why an order that was found cannot be handed over. */
function refusal({ tokenNumber, status, at }) {
  if (status === 'collected') return `Token ${tokenNumber} was collected at ${formatDateTime(at)}.`;
  if (status === 'pending' || status === 'printing') {
    return `Token ${tokenNumber} is not ready yet. Its status is ${statusMeta[status].label}.`;
  }
  return `Token ${tokenNumber} cannot be collected. Its status is ${statusMeta[status].label}.`;
}

export default function CollectPage() {
  const [params, setParams] = useSearchParams();
  const startToken = params.get('token'); // from the Collect button in the queue
  const [order, setOrder] = useState(null);
  const [problem, setProblem] = useState(null);
  const { mutateAsync, isPending } = useFindForCollection();

  const find = useCallback(
    async (input) => {
      setProblem(null);
      try {
        const found = await mutateAsync(input);
        if (!found) setProblem(`No order at this shop has token ${input.token}.`);
        else if (found.status !== 'ready') setProblem(refusal({ ...found, at: found.endedAt }));
        else setOrder(found);
      } catch (err) {
        setProblem(err.code === 'NOT_READY' ? refusal(err.details) : err.message);
      }
    },
    [mutateAsync],
  );
  const onCode = useCallback((code) => find({ code }), [find]);

  const looked = useRef(false);
  useEffect(() => {
    if (!startToken || looked.current) return;
    looked.current = true;
    find({ token: startToken });
  }, [startToken, find]);

  const restart = () => {
    setOrder(null);
    setProblem(null);
    if (startToken) setParams({}, { replace: true });
  };

  const fromQueue = startToken && !problem && !order;
  return (
    <div className="mx-auto max-w-[420px]">
      <PageHeader title={order ? 'Confirm handover' : 'Collect'} />
      {order && <ConfirmCollection order={order} onDone={restart} onBack={restart} />}
      {fromQueue && <SkeletonList count={2} className="h-32" label="Finding the order" />}
      {!order && !fromQueue && (
        <div className="grid gap-6">
          {problem ? (
            <div role="alert" className="rounded-card bg-danger-soft p-5 text-danger">
              <p>{problem}</p>
              <Button variant="secondary" className="mt-3" onClick={restart}>
                Scan again
              </Button>
            </div>
          ) : (
            <QrScanner onCode={onCode}>
              {isPending ? 'Finding the order' : "Point the camera at the student's QR code"}
            </QrScanner>
          )}
          <TokenForm busy={isPending} onFind={(token) => find({ token })} />
        </div>
      )}
    </div>
  );
}

function TokenForm({ busy, onFind }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { token: '' } });
  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ token }) => onFind(token.trim()))}
      className="grid gap-2.5"
    >
      <Input
        label="Or enter the token"
        inputMode="numeric"
        autoComplete="off"
        error={errors.token?.message}
        {...register('token', {
          validate: (v) => /^\s*[1-9]\d{0,8}\s*$/.test(v) || 'Enter the token number, such as 248.',
        })}
      />
      <Button type="submit" variant="secondary" busy={busy}>
        Find order
      </Button>
    </form>
  );
}
