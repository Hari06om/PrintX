import { useEffect, useRef } from 'react';
import { getTheme } from '../../utils/theme.js';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const FLEXIBLE_MIN_WIDTH = 300; // Cloudflare's narrowest wide box

const LOAD_TIMEOUT_MS = 10_000;

export const NO_TOKEN = { token: null, problem: null };

let loading;
function loadScript() {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const block = () => {
      clearTimeout(timer);
      script.remove();
      loading = undefined; // the next attempt loads it again
      reject(new Error('Turnstile was blocked'));
    };
    const timer = setTimeout(block, LOAD_TIMEOUT_MS);
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => {
      if (!window.turnstile) return block(); // some blockers answer with an empty script
      clearTimeout(timer);
      return resolve();
    };
    script.onerror = block;
    document.head.append(script);
  });
  return loading;
}

/**
 * Cloudflare's bot check. It reports `{ token, problem }`, where the problem is 'blocked' when the
 * script did not load and 'failed' when the check itself went wrong. A token works once, so give
 * this component a new `key` after each attempt.
 */
export function Turnstile({ siteKey, onChange }) {
  const box = useRef(null);
  useEffect(() => {
    let widget;
    let gone = false;
    const reset = () => onChange(NO_TOKEN);
    const fail = (code) => {
      console.warn('Turnstile check failed', code); // for example a key made for another domain
      onChange({ token: null, problem: 'failed' });
      return true; // handled here, so Cloudflare does not log it as well
    };
    const blocked = () => !gone && onChange({ token: null, problem: 'blocked' });
    loadScript()
      .then(() => {
        if (gone) return;
        widget = window.turnstile.render(box.current, {
          sitekey: siteKey,
          theme: getTheme(),
          size: box.current.clientWidth < FLEXIBLE_MIN_WIDTH ? 'compact' : 'flexible',
          callback: (token) => onChange({ token, problem: null }),
          'expired-callback': reset, // Cloudflare then fetches a new token by itself
          'error-callback': fail,
          'unsupported-callback': fail,
        });
      }, blocked)
      .catch((err) => !gone && fail(err.message));
    return () => {
      gone = true;
      reset();
      if (widget) window.turnstile.remove(widget);
    };
  }, [siteKey, onChange]);
  return <div ref={box} />;
}
