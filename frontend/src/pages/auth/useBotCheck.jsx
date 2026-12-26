import { useCallback, useState } from 'react';
import { NO_TOKEN, Turnstile } from './Turnstile.jsx';

const MESSAGES = {
  blocked:
    'The spam check could not load. Allow challenges.cloudflare.com in your ad or script blocker, then try again.',
  failed: 'The spam check did not work. Press the button to try again.',
  waiting: 'Finish the spam check above, then press the button again.',
};

/**
 * The bot check of a sign-up form. Show `element` above the button, call `start` when the form is
 * first used, send only when `passed()`, add the token with `sign`, and `renew` after a failure.
 */
export function useBotCheck() {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY; // without it there is no bot check
  const [started, setStarted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [{ token, problem }, setCheck] = useState(NO_TOKEN);
  const [waiting, setWaiting] = useState(false);
  const onCheck = useCallback((check) => {
    setCheck(check);
    if (check.token) setWaiting(false);
  }, []);
  const message = MESSAGES[problem ?? (waiting && !token ? 'waiting' : null)];

  return {
    // People who only read the page never contact Cloudflare.
    start: () => setStarted(true),
    passed: () => {
      if (!siteKey || token) return true;
      if (problem) setAttempt((n) => n + 1);
      setStarted(true); // a password manager can fill the form without focusing it
      setWaiting(true);
      return false;
    },
    sign: (values) => (siteKey ? { ...values, turnstileToken: token } : values),
    renew: () => {
      setAttempt((n) => n + 1); // a token works once
      setWaiting(false);
    },
    element: (
      <>
        {siteKey && started && <Turnstile key={attempt} siteKey={siteKey} onChange={onCheck} />}
        {message && (
          <p role="alert" className="text-sm text-error">
            {message}
          </p>
        )}
      </>
    ),
  };
}
