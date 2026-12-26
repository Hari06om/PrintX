import { useVisits } from '../../hooks/useAdmin.js';
import { Card } from '../ui/Card.jsx';
import { ErrorState, Skeleton } from '../ui/States.jsx';

const NAMES = {
  '/': 'Home',
  '/login': 'Log in',
  '/register': 'Create account',
  '/register/shop': 'Register a shop',
  '/password': 'Change password',
  '/privacy': 'Privacy policy',
  '/terms': 'Terms and conditions',
  '/shops': 'Shop list',
  '/shops/:id/order': 'New order',
  '/orders': 'My orders',
  '/orders/:id': 'Order',
  '/orders/:id/receipt': 'Receipt',
  '/shop/queue': 'Shop queue',
  '/shop/collect': 'Collect',
  '/shop/settings': 'Shop settings',
  '/admin': 'Admin',
  '/admin/people': 'Admin: people',
  '/admin/orders': 'Admin: orders',
  other: 'Other addresses',
};

export function VisitSummary() {
  const { data: visits, error, refetch } = useVisits();
  return (
    <section className="mt-16">
      <h2 className="text-heading font-bold text-ink">Page visits and sign-ups</h2>
      <p className="mb-4 text-muted">Only from visitors who allowed counting.</p>
      {!visits && error && <ErrorState error={error} onRetry={refetch} />}
      {!visits && !error && <Skeleton className="h-40" />}
      {visits && (
        <Card className="grid gap-6 lg:grid-cols-2">
          <div className="grid gap-6 self-start">
            <dl className="grid grid-cols-3 gap-4">
              <Total label="Today" value={visits.today} />
              <Total label="7 days" value={visits.last7Days} />
              <Total label="30 days" value={visits.last30Days} />
            </dl>
            <dl className="grid grid-cols-2 gap-4 border-t border-line pt-6">
              <Total label="Sign-up clicks, 30 days" value={visits.events.signup_click} />
              <Total label="Completed sign-ups, 30 days" value={visits.events.signup_done} />
            </dl>
          </div>
          {visits.pages.length === 0 ? (
            <p className="text-muted">No visits counted yet.</p>
          ) : (
            <table className="w-full text-left tabular-nums">
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  <th className="py-2 font-medium">Page</th>
                  <th className="py-2 text-right font-medium">Visits, 30 days</th>
                </tr>
              </thead>
              <tbody>
                {visits.pages.map(({ page, count }) => (
                  <tr key={page} className="border-b border-line last:border-0">
                    <td className="py-2">{NAMES[page] ?? page}</td>
                    <td className="py-2 text-right">{count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </section>
  );
}

function Total({ label, value }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-serif text-display leading-none text-ink tabular-nums">{value}</dd>
    </div>
  );
}
