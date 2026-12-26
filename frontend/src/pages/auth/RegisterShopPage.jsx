import { Link } from 'react-router';
import { PublicFrame } from '../../components/layout/PublicLayout.jsx';
import { usePageMeta } from '../../hooks/usePageMeta.js';
import { RegisterShopForm } from './RegisterShopForm.jsx';

const STEPS = [
  ['First', 'Send your shop', 'Its name, place and prices, and a login of your own.'],
  ['Then', 'The admin approves it', 'The campus admin checks that the shop is real.'],
  [
    'Finally',
    'Open for orders',
    'Log in, open the shop in Settings and print from one live queue.',
  ],
];

export function RegisterShopPage() {
  usePageMeta(
    'Register your shop',
    'Bring your campus print shop to PrintX: one live queue, your own prices and QR code handover.',
  );
  return (
    <PublicFrame>
      <section className="bg-surface">
        <div className="shell grid gap-10 py-12 lg:grid-cols-[1fr_590px] lg:gap-25 lg:py-25">
          <div>
            <h1 className="text-4xl leading-tight font-bold text-balance text-ink lg:text-display">
              Register your shop
            </h1>
            <p className="mt-4 text-muted">
              Already approved?{' '}
              <Link to="/login" className="font-medium text-link underline">
                Log in
              </Link>
            </p>
            <ol className="mt-10 grid gap-8 lg:mt-20 lg:gap-12">
              {STEPS.map(([label, title, text]) => (
                <li key={title}>
                  <p className="font-serif text-section text-ink">{label}</p>
                  <p className="text-title font-bold text-ink">{title}</p>
                  <p className="text-muted">{text}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative self-start rounded-card panel-paper p-6 sm:p-10">
            <RegisterShopForm />
          </div>
        </div>
      </section>
    </PublicFrame>
  );
}
