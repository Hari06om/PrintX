import { Link, Navigate } from 'react-router';
import orderScreen from '../../assets/order-screen.webp';
import { buttonClass } from '../../components/ui/styles.js';
import { homeOf, useAuth } from '../../context/auth.js';
import { usePageMeta } from '../../hooks/usePageMeta.js';

const STEPS = [
  ['Upload your file', 'Send a PDF, JPG or PNG and see the exact price before you order.'],
  ['Follow the queue', 'Your token and place update by themselves, so you can wait anywhere.'],
  ['Collect with a QR code', 'Come when it says Ready, show the code and pay at the counter.'],
];

export function HomePage() {
  const { user } = useAuth();
  usePageMeta(
    'PrintX: campus printing without the wait',
    'Upload your file, see the exact price and follow the queue from your phone. Collect your campus printout with a QR code.',
  );
  if (user) return <Navigate to={homeOf(user)} replace />;
  return (
    <div className="grid items-center gap-10 py-8 md:grid-cols-[1fr_auto] md:gap-16 lg:py-14">
      <div>
        <h1 className="max-w-xl text-4xl leading-tight font-bold text-balance text-ink lg:text-5xl">
          Campus printing, without the wait
        </h1>
        <p className="mt-4 max-w-lg text-section">
          Order from your phone and walk to the shop when your pages are ready.
        </p>
        <Link
          to="/register"
          className={buttonClass('primary', 'mt-6 !min-h-13 !px-6 max-sm:w-full')}
        >
          Create a student account
        </Link>
        <ol className="mt-10 grid max-w-lg gap-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-4">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-link"
              >
                {i + 1}
              </span>
              <div>
                <h2 className="font-semibold text-ink">{title}</h2>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <img
        src={orderScreen}
        width="576"
        height="808"
        alt="An order in PrintX on a phone: the token number, the place in the queue and the waiting time."
        className="mx-auto w-64 rounded-[28px] border-4 border-[#142b4a] lg:w-72"
      />
    </div>
  );
}
