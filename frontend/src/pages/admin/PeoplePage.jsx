import { Ban } from 'lucide-react';
import { useState } from 'react';
import { AccountStatusModal } from '../../components/admin/ManageModals.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { EmptyState, ErrorState, LoadMore, SkeletonList } from '../../components/ui/States.jsx';
import { useDebounced } from '../../hooks/useDebounced.js';
import { useUsers } from '../../hooks/useAdmin.js';
import { formatDateTime } from '../../utils/format.js';

const SHOW = [
  ['', 'Everyone'],
  ['student', 'Students'],
  ['shopkeeper', 'Shopkeepers'],
  ['admin', 'Admins'],
  ['blocked', 'Blocked or removed'],
];
const ROLE = { student: 'Student', shopkeeper: 'Shopkeeper', admin: 'Admin' };
const STATE = { suspended: 'Blocked', deactivated: 'Removed' };

export default function PeoplePage() {
  const [search, setSearch] = useState('');
  const [show, setShow] = useState('');
  const [modal, setModal] = useState(null); // { user, status }
  const q = useDebounced(search.trim());
  const users = useUsers({ q, ...(show === 'blocked' ? { blocked: 'true' } : { role: show }) });
  return (
    <>
      <PageHeader title="People" subtitle="Everyone with an account. Blocking keeps all records." />
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="mb-6 grid gap-3 sm:grid-cols-2"
      >
        <Input
          label="Name or email"
          type="search"
          maxLength={60}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Show"
          value={show}
          onChange={(e) => setShow(e.target.value)}
          options={SHOW}
        />
      </form>
      {users.data?.length > 0 && (
        <ul className="grid grid-cols-1 gap-3">
          {users.data.map((user) => (
            <UserRow key={user.id} user={user} onChange={(status) => setModal({ user, status })} />
          ))}
        </ul>
      )}
      {users.data?.length === 0 && <EmptyState message="No accounts match." />}
      {!users.data && users.error && <ErrorState error={users.error} onRetry={users.refetch} />}
      {!users.data && !users.error && <SkeletonList count={5} label="Loading people" />}
      <LoadMore query={users} />
      {modal && <AccountStatusModal {...modal} onClose={() => setModal(null)} />}
    </>
  );
}

function UserRow({ user, onChange }) {
  const active = user.status === 'active';
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-card panel p-5">
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere text-ink">{user.name}</p>
        <p className="text-sm wrap-anywhere text-muted">{user.email}</p>
        <p className="text-sm text-muted">
          {ROLE[user.role]}
          {user.shopName && ` · ${user.shopName}`} · Joined {formatDateTime(user.createdAt)}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {!active && (
          <Badge icon={Ban} className="bg-danger-soft text-danger">
            {STATE[user.status]}
          </Badge>
        )}
        {user.role !== 'admin' && (
          <Button
            variant={active ? 'danger' : 'secondary'}
            aria-label={`${active ? 'Block' : 'Unblock'} ${user.name}`}
            onClick={() => onChange(active ? 'suspended' : 'active')}
          >
            {active ? 'Block' : 'Unblock'}
          </Button>
        )}
      </div>
    </li>
  );
}
