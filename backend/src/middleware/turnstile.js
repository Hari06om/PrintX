import { AppError } from '../utils/AppError.js';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 5000;
// Cloudflare's codes for a token that is wrong, used or too old. Other codes are our problem.
const BAD_TOKEN = new Set([
  'missing-input-response',
  'invalid-input-response',
  'timeout-or-duplicate',
]);

export const turnstileSecret = () => process.env.TURNSTILE_SECRET_KEY?.trim();

async function askCloudflare(secret, token) {
  const res = await fetch(VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, response: token }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const result = await res.json();
  if (result.success === true) return true;
  const codes = result['error-codes'] ?? [];
  if (codes.length > 0 && codes.every((code) => BAD_TOKEN.has(code))) return false;
  throw new Error(`Cloudflare answered ${res.status} ${codes.join(', ')}`);
}

/** Cloudflare's bot check on sign-up. Without TURNSTILE_SECRET_KEY it is off. */
export async function turnstile(req, _res, next) {
  const { turnstileToken: token, ...body } = req.body;
  req.body = body;
  const secret = turnstileSecret();
  if (!secret) return next();

  const passed =
    Boolean(token) &&
    (await askCloudflare(secret, token).catch((err) => {
      console.error('Turnstile check failed', err.message);
      throw new AppError(
        503,
        'CHECK_UNAVAILABLE',
        'The spam check is not available right now. Please try again.',
      );
    }));
  if (!passed) {
    throw new AppError(422, 'SPAM_CHECK', 'The spam check did not pass. Please try again.');
  }
  return next();
}
