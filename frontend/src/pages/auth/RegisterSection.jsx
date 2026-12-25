import { Link } from 'react-router';
import { RegisterForm } from './RegisterForm.jsx';

const DETAILS = [
  ['Free', 'An account costs nothing.', 'You pay only for printouts'],
  ['Quick', 'Name, email and a password.', 'No app to install'],
  ['Private', 'Your files are deleted when the order ends.', 'Only your shop sees them'],
  ['For students', 'Shops have their own form.', 'Up to 3 active orders'],
];

/** The sand section: what you get on the left, the form in a light card on the right. */
export function RegisterSection({ heading: Heading }) {
  const Sub = Heading === 'h1' ? 'h2' : 'h3';
  return (
    <section id="register" className="bg-surface">
      <div className="shell grid gap-10 py-12 lg:grid-cols-[1fr_590px] lg:gap-25 lg:py-25">
        <div>
          <Heading className="text-4xl leading-tight font-bold text-balance text-ink lg:text-display">
            Create a student account
          </Heading>
          <p className="mt-4 text-muted">
            Have an account?{' '}
            <Link to="/login" className="font-medium text-link underline">
              Log in
            </Link>
          </p>
          <p className="mt-2 text-muted">
            Do you run a print shop?{' '}
            <Link to="/register/shop" className="font-medium text-link underline">
              Register your shop
            </Link>
          </p>
          <ul className="mt-10 grid gap-x-10 gap-y-10 max-lg:hidden lg:mt-20 lg:grid-cols-2 lg:gap-y-16">
            {DETAILS.map(([title, text, note]) => (
              <li key={title}>
                <Sub className="text-title font-bold text-ink">{title}</Sub>
                <p className="text-muted">{text}</p>
                <p className="mt-1 font-serif text-section text-ink">{note}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative self-start rounded-card panel-paper p-6 sm:p-10">
          <Sub className="mb-6 text-title font-bold text-ink">Your details</Sub>
          <RegisterForm />
        </div>
      </div>
    </section>
  );
}
