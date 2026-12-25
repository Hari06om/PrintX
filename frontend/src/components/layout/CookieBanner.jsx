import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { saveConsent, useConsent } from '../../utils/consent.js';
import { Button } from '../ui/Button.jsx';
import { Switch } from '../ui/Switch.jsx';

/** Part of the page, not on top of it, so it never covers the main button or the tabs. */
export function CookieBanner() {
  const answer = useConsent();
  const [choosing, setChoosing] = useState(false);
  if (answer) return null;
  return (
    <section aria-label="Cookies and visit counting" className="no-print panel">
      <div className="shell flex flex-wrap items-center gap-3 py-3">
        <p className="min-w-60 flex-1 text-sm">
          PrintX uses one cookie to keep you logged in. May we also count page visits, sign-up
          clicks and completed sign-ups? We never store who you are.{' '}
          <Link to="/privacy#cookies" className="font-medium text-link underline">
            How we use cookies
          </Link>
        </p>
        {choosing ? (
          <Choices />
        ) : (
          <div className="flex gap-2 max-sm:w-full">
            <Answer onClick={() => setChoosing(true)}>Choose</Answer>
            <Answer onClick={() => saveConsent('no')}>No thanks</Answer>
            <Answer onClick={() => saveConsent('yes')}>Allow</Answer>
          </div>
        )}
      </div>
    </section>
  );
}

function Choices() {
  const [counting, setCounting] = useState(false);
  const ref = useRef(null);
  useEffect(() => ref.current.focus(), []); // the button that opened this is gone
  return (
    <div ref={ref} tabIndex={-1} className="grid w-full max-w-xl gap-3 outline-none">
      <Switch
        label="Login cookie"
        description="Always on. PrintX cannot work without it."
        checked
        disabled
        onChange={() => {}}
      />
      <Switch
        label="Visit counting"
        description="Daily totals of page visits, sign-up clicks and completed sign-ups. No name, account or address."
        checked={counting}
        onChange={setCounting}
      />
      <Answer onClick={() => saveConsent(counting ? 'yes' : 'no')}>Save choices</Answer>
    </div>
  );
}

// All answers look the same, so none is pushed.
const Answer = (props) => (
  <Button
    variant="secondary"
    className="whitespace-nowrap !min-h-11 !px-5 text-sm max-sm:flex-1 max-sm:!px-2"
    {...props}
  />
);
