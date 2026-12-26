import { Controller, useForm, useWatch } from 'react-hook-form';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { ErrorState, SkeletonList } from '../../components/ui/States.jsx';
import { Switch } from '../../components/ui/Switch.jsx';
import { useOwnShop, useUpdateShop } from '../../hooks/useShopQueue.js';
import { plural, rupeesToPaise } from '../../utils/format.js';
import { notifyError, notifySuccess } from '../../utils/notify.js';
import { rateRules, wholeNumber } from '../../utils/rules.js';

export default function SettingsPage() {
  const { data: shop, error, refetch } = useOwnShop();
  return (
    <div className="mx-auto max-w-[660px]">
      <PageHeader title="Settings" />
      {shop && (
        <div className="grid gap-6">
          <OpenSwitch shop={shop} />
          <SettingsForm shop={shop} />
        </div>
      )}
      {!shop && error && <ErrorState error={error} onRetry={refetch} />}
      {!shop && !error && <SkeletonList label="Loading settings" />}
    </div>
  );
}

/** Saves at once, because closing the counter cannot wait for a form. */
function OpenSwitch({ shop }) {
  const update = useUpdateShop();
  return (
    <Card>
      <Switch
        label={shop.isOpen ? 'Open for new orders' : 'Closed for new orders'}
        description="Orders already in the queue are not affected."
        checked={update.isPending ? update.variables.isOpen : shop.isOpen}
        disabled={update.isPending}
        onChange={(isOpen) =>
          update.mutate(
            { isOpen },
            {
              onSuccess: () =>
                notifySuccess(isOpen ? 'The shop is open.' : 'The shop is closed for new orders.'),
              onError: notifyError,
            },
          )
        }
      />
    </Card>
  );
}

const toForm = (shop) => ({
  maxWaitingOrders: String(shop.maxWaitingOrders),
  avgMinutesPerOrder: String(shop.avgMinutesPerOrder),
  bw: String(shop.pricing.bwPerPagePaise / 100),
  color: String(shop.pricing.colorPerPagePaise / 100),
  supportsColor: shop.supports.color,
  supportsDuplex: shop.supports.duplex,
});

function SettingsForm({ shop }) {
  const update = useUpdateShop();
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    defaultValues: toForm(shop),
    // The admin can change the shop too. Fields that were not touched here follow along.
    values: toForm(shop),
    resetOptions: { keepDirtyValues: true, keepDirty: true },
  });
  const limit = Number(useWatch({ control, name: 'maxWaitingOrders' }));

  const save = (v) =>
    update.mutate(
      {
        maxWaitingOrders: Number(v.maxWaitingOrders),
        avgMinutesPerOrder: Number(v.avgMinutesPerOrder),
        pricing: { bwPerPagePaise: rupeesToPaise(v.bw), colorPerPagePaise: rupeesToPaise(v.color) },
        supports: { color: v.supportsColor, duplex: v.supportsDuplex },
      },
      {
        onSuccess: (saved) => {
          reset(toForm(saved));
          notifySuccess('Settings saved.');
        },
        onError: notifyError,
      },
    );

  return (
    <Card>
      <form onSubmit={handleSubmit(save)} noValidate className="grid gap-6">
        <div>
          <Input
            label="Waiting limit"
            inputMode="numeric"
            help="New orders stop when this many are waiting or printing."
            error={errors.maxWaitingOrders?.message}
            {...register('maxWaitingOrders', wholeNumber(1, 200))}
          />
          {limit >= 1 && limit <= shop.waitingCount && (
            <p role="status" className="mt-2 rounded-tile bg-wait-soft p-4 text-sm text-wait">
              {plural(shop.waitingCount, 'order')} {shop.waitingCount === 1 ? 'is' : 'are'} waiting.
              New orders start again when fewer than {limit} remain.
            </p>
          )}
        </div>
        <Input
          label="Average minutes per order"
          inputMode="numeric"
          help={'Used for the "About 12 min" estimate that students see.'}
          error={errors.avgMinutesPerOrder?.message}
          {...register('avgMinutesPerOrder', wholeNumber(1, 60))}
        />
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Black and white, ₹ per page"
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
          <p className="mt-2 text-sm text-muted">
            New rates apply to new orders only. Double-sided printing uses the same rate per page.
          </p>
        </div>
        {[
          ['supportsColor', 'Colour printing available'],
          ['supportsDuplex', 'Double-sided printing available'],
        ].map(([name, label]) => (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field }) => (
              <Switch label={label} checked={field.value} onChange={field.onChange} />
            )}
          />
        ))}
        <Button type="submit" busy={update.isPending} disabled={!isDirty}>
          Save settings
        </Button>
      </form>
    </Card>
  );
}
