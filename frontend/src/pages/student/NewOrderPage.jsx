import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { CopiesStepper } from '../../components/orders/CopiesStepper.jsx';
import { FileDrop } from '../../components/orders/FileDrop.jsx';
import { PriceSummary } from '../../components/orders/PriceSummary.jsx';
import { shopState } from '../../components/shop/shopState.js';
import { Button } from '../../components/ui/Button.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Segmented } from '../../components/ui/Segmented.jsx';
import { ErrorState, SkeletonList } from '../../components/ui/States.jsx';
import { buttonClass } from '../../components/ui/styles.js';
import { usePlaceOrder } from '../../hooks/useOrders.js';
import { useShop } from '../../hooks/useShops.js';
import { countPages } from '../../utils/file.js';
import { plural } from '../../utils/format.js';
import { notifySuccess } from '../../utils/notify.js';

export function NewOrderPage() {
  const { id } = useParams();
  const { data: shop, error, refetch } = useShop(id);
  if (!shop && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!shop) return <SkeletonList count={4} className="h-20" label="Loading the order form" />;
  return <OrderForm shop={shop} key={shop.id} />;
}

const COPIES_ERROR = 'Copies must be a whole number from 1 to 50.';
const validCopies = (v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 50;

function OrderForm({ shop }) {
  const navigate = useNavigate();
  const [lastTry, setLastTry] = useState(null); // { values, requestId }
  const [progress, setProgress] = useState(null);
  const placeOrder = usePlaceOrder();
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({ defaultValues: { file: null, copies: '1', colorMode: 'bw', sides: 'single' } });
  const { file, copies, colorMode, sides } = useWatch({ control });

  // Each chosen file gets its own entry, so an old count can never belong to a new file.
  const pages = useQuery({
    queryKey: ['page-count', file?.name, file?.size, file?.lastModified],
    queryFn: () => countPages(file),
    enabled: Boolean(file),
    networkMode: 'always',
    retry: false,
    staleTime: Infinity,
  });
  const pageCount = file ? pages.data : undefined;

  const unitPaise =
    colorMode === 'color' ? shop.pricing.colorPerPagePaise : shop.pricing.bwPerPagePaise;
  const estimatePaise =
    pageCount && validCopies(copies) ? pageCount * Number(copies) * unitPaise : null;

  const submit = (values) => {
    // The same order keeps its key, so a retry is safe. A changed one is a new order: with the old
    // key the server would answer with the order it may have saved before.
    const same = lastTry && Object.keys(values).every((k) => values[k] === lastTry.values[k]);
    const requestId = same ? lastTry.requestId : crypto.randomUUID();
    setLastTry({ values, requestId });
    setProgress(0);
    placeOrder.mutate(
      {
        ...values,
        copies: Number(values.copies),
        shopId: shop.id,
        requestId,
        onProgress: setProgress,
      },
      {
        onSuccess: (order) => {
          notifySuccess(`Order placed. Your token is ${order.tokenNumber}.`);
          navigate(`/orders/${order.id}`, { replace: true, state: { estimatePaise } });
        },
        onSettled: () => setProgress(null),
      },
    );
  };

  const failure = placeOrder.error;
  const unavailable = failure?.code === 'SHOP_UNAVAILABLE' || !shop.accepting;
  return (
    <form
      onSubmit={handleSubmit(submit)}
      noValidate
      className="mx-auto max-w-[560px] max-sm:pb-20 lg:max-w-none"
    >
      <PageHeader title="New order" subtitle={`${shop.name}, ${shop.location}`} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-15">
        <div className="grid grid-cols-1 gap-6">
          <Controller
            name="file"
            control={control}
            rules={{ required: 'Choose a PDF or photo to print.' }}
            render={({ field }) => (
              <FileDrop
                file={field.value}
                onFile={(next) => {
                  placeOrder.reset();
                  setValue('file', next, { shouldValidate: Boolean(next) });
                }}
                error={errors.file?.message ?? (file && pages.error?.message)}
                detail={pageCount && plural(pageCount, 'page')}
                progress={progress}
              />
            )}
          />
          <Controller
            name="copies"
            control={control}
            rules={{ validate: (v) => validCopies(v) || COPIES_ERROR }}
            render={({ field: { ref, ...field } }) => (
              <CopiesStepper {...field} inputRef={ref} error={errors.copies?.message} />
            )}
          />
          <Segmented
            label="Colour"
            value={colorMode}
            onChange={(v) => setValue('colorMode', v)}
            options={[
              { value: 'bw', label: 'Black & white' },
              {
                value: 'color',
                label: shop.supports.color ? 'Colour' : 'Colour not available',
                disabled: !shop.supports.color,
              },
            ]}
          />
          {(shop.supports.duplex || sides === 'double') && (
            <Segmented
              label="Sides"
              value={sides}
              onChange={(v) => setValue('sides', v)}
              options={[
                { value: 'single', label: 'Single-sided' },
                {
                  value: 'double',
                  label: shop.supports.duplex ? 'Double-sided' : 'Double-sided not available',
                  disabled: !shop.supports.duplex,
                },
              ]}
            />
          )}
        </div>
        <div className="grid gap-5">
          <PriceSummary
            pageCount={pageCount}
            counting={Boolean(file) && pages.isFetching}
            copies={copies}
            unitPaise={unitPaise}
            estimatePaise={estimatePaise}
          />
          {(failure || unavailable) && (
            <div role="alert" className="rounded-card bg-danger-soft p-5 text-danger">
              <p>
                {unavailable
                  ? `${shop.accepting ? 'This shop is now full or closed' : shopState(shop).reason}. Choose another shop.`
                  : failure.message}
              </p>
              {unavailable && (
                <Link to="/shops" className={buttonClass('secondary', 'mt-3')}>
                  See shops
                </Link>
              )}
              {failure?.code === 'ACTIVE_LIMIT' && (
                <Link to="/orders" className={buttonClass('secondary', 'mt-3')}>
                  See my orders
                </Link>
              )}
            </div>
          )}
          <div className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-[calc(65px+env(safe-area-inset-bottom))] max-sm:z-10 max-sm:border-t max-sm:border-line max-sm:bg-paper max-sm:p-3">
            <Button
              type="submit"
              className="w-full"
              busy={placeOrder.isPending}
              disabled={!shop.accepting || Boolean(file && pages.error)}
            >
              {placeOrder.isPending ? 'Placing order' : failure ? 'Try again' : 'Place order'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
