import { DoorClosed, DoorOpen, KeyRound, Pencil, Plus, UserCog, UserPlus } from 'lucide-react';
import { useState } from 'react';
import {
  AddShopkeeperModal,
  ResetPasswordModal,
  ShopModal,
  TemporaryPasswordModal,
} from '../../components/admin/AdminModals.jsx';
import { CloseShopModal, ManageKeeperModal } from '../../components/admin/ManageModals.jsx';
import { ShopRequests } from '../../components/admin/ShopRequests.jsx';
import { VisitSummary } from '../../components/admin/VisitSummary.jsx';
import { shopState } from '../../components/shop/shopState.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { EmptyState, ErrorState, SkeletonList } from '../../components/ui/States.jsx';
import { useAdminShops } from '../../hooks/useAdmin.js';
import { formatMoney } from '../../utils/format.js';

export default function AdminPage() {
  const { data: shops, error, refetch } = useAdminShops();
  const [modal, setModal] = useState(null);
  const close = () => setModal(null);
  const showPassword = (result) => setModal({ type: 'password', ...result });

  return (
    <>
      <PageHeader
        title="Shops"
        subtitle="Create shops and the accounts of the people who run them."
      >
        <Button onClick={() => setModal({ type: 'shop' })}>
          <Plus className="size-5" aria-hidden="true" /> Add shop
        </Button>
      </PageHeader>
      <ShopRequests />
      {shops?.length > 0 && (
        <ul className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {shops.map((shop) => (
            <ShopRow key={shop.id} shop={shop} onOpen={setModal} />
          ))}
        </ul>
      )}
      {shops?.length === 0 && <EmptyState message="No shops yet. Add the first one." />}
      {!shops && error && <ErrorState error={error} onRetry={refetch} />}
      {!shops && !error && <SkeletonList className="h-40" label="Loading shops" />}
      <VisitSummary />

      {modal?.type === 'shop' && <ShopModal shop={modal.shop} onClose={close} />}
      {modal?.type === 'close' && <CloseShopModal shop={modal.shop} onClose={close} />}
      {modal?.type === 'manage' && (
        <ManageKeeperModal keeper={modal.keeper} shops={shops} onClose={close} />
      )}
      {modal?.type === 'keeper' && (
        <AddShopkeeperModal shop={modal.shop} onClose={close} onCreated={showPassword} />
      )}
      {modal?.type === 'reset' && (
        <ResetPasswordModal keeper={modal.keeper} onClose={close} onReset={showPassword} />
      )}
      {modal?.type === 'password' && (
        <TemporaryPasswordModal
          keeper={modal.shopkeeper}
          password={modal.temporaryPassword}
          onClose={close}
        />
      )}
    </>
  );
}

function ShopRow({ shop, onOpen }) {
  const state = shopState(shop);
  const CloseIcon = shop.closedByAdmin ? DoorOpen : DoorClosed;
  return (
    <Card as="li" className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-title font-bold text-ink">{shop.name}</h2>
          <p className="text-sm text-muted">{shop.location}</p>
        </div>
        <Badge icon={state.icon} className={state.className}>
          {state.label}
        </Badge>
      </div>
      <p className="text-sm tabular-nums">
        {shop.waitingCount} of {shop.maxWaitingOrders} waiting ·{' '}
        {formatMoney(shop.pricing.bwPerPagePaise)} B/W ·{' '}
        {shop.supports.color
          ? `${formatMoney(shop.pricing.colorPerPagePaise)} colour`
          : 'no colour'}
      </p>
      {shop.closedByAdmin && (
        <p className="text-sm text-muted">You closed this shop. Its shopkeepers cannot open it.</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          className="!px-3"
          aria-label={`Edit ${shop.name}`}
          onClick={() => onOpen({ type: 'shop', shop })}
        >
          <Pencil className="size-4" aria-hidden="true" /> Edit
        </Button>
        <Button
          variant="secondary"
          className="!px-3"
          aria-label={`${shop.closedByAdmin ? 'Allow opening' : 'Close'} ${shop.name}`}
          onClick={() => onOpen({ type: 'close', shop })}
        >
          <CloseIcon className="size-4" aria-hidden="true" />{' '}
          {shop.closedByAdmin ? 'Allow opening' : 'Close shop'}
        </Button>
      </div>
      <div className="mt-auto border-t border-line pt-4">
        <h3 className="mb-1 text-xs font-medium text-ink">Shopkeepers</h3>
        {shop.shopkeepers.length === 0 && (
          <p className="text-sm text-muted">None yet. This shop cannot process orders.</p>
        )}
        <ul>
          {shop.shopkeepers.map((keeper) => (
            <li key={keeper.id} className="flex flex-wrap items-center justify-between gap-x-2">
              <span className="min-w-0">
                <span className="block truncate">
                  {keeper.name}
                  {keeper.blocked && ' (blocked)'}
                </span>
                <span className="block truncate text-sm text-muted">{keeper.email}</span>
              </span>
              <span className="flex">
                <Button
                  variant="ghost"
                  aria-label={`Reset password of ${keeper.name}`}
                  onClick={() => onOpen({ type: 'reset', keeper })}
                >
                  <KeyRound className="size-4" aria-hidden="true" /> Reset
                </Button>
                <Button
                  variant="ghost"
                  aria-label={`Move or remove ${keeper.name}`}
                  onClick={() => onOpen({ type: 'manage', keeper })}
                >
                  <UserCog className="size-4" aria-hidden="true" /> Manage
                </Button>
              </span>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          className="mt-3 w-full"
          aria-label={`Add shopkeeper to ${shop.name}`}
          onClick={() => onOpen({ type: 'keeper', shop })}
        >
          <UserPlus className="size-4" aria-hidden="true" /> Add shopkeeper
        </Button>
      </div>
    </Card>
  );
}
