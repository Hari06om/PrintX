import { Link } from 'react-router';

/** A trap for bots: people never see or reach this field. The server checks it. */
export const BotTrap = (props) => (
  <div aria-hidden="true" className="absolute -left-[9999px]">
    <label>
      Leave this empty
      <input type="text" tabIndex={-1} autoComplete="off" {...props} />
    </label>
  </div>
);

export const Agreement = () => (
  <p className="text-sm text-muted">
    By creating an account you agree to the{' '}
    <Link to="/terms" className="text-link underline">
      terms
    </Link>{' '}
    and the{' '}
    <Link to="/privacy" className="text-link underline">
      privacy policy
    </Link>
    .
  </p>
);
