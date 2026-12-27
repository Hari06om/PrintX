import { createHmac, timingSafeEqual } from 'node:crypto';
import { AppError } from '../utils/AppError.js';

// The only file that talks to Razorpay or reads its secrets.
const API = 'https://api.razorpay.com/v1';
const TIMEOUT_MS = 15_000;

export const keyId = () => process.env.RAZORPAY_KEY_ID?.trim();
const keySecret = () => process.env.RAZORPAY_KEY_SECRET?.trim();
const webhookSecret = () => process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

/** Without keys, everyone pays at the counter. */
export const paymentsOn = () => Boolean(keyId() && keySecret());
export const isTestMode = () => keyId().startsWith('rzp_test_');

async function call(method, path, { body, headers } = {}) {
  const login = Buffer.from(`${keyId()}:${keySecret()}`).toString('base64');
  try {
    const res = await fetch(API + path, {
      method,
      headers: { Authorization: `Basic ${login}`, 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = await res.json();
    if (!res.ok) throw new Error(`${res.status} ${answer.error?.description ?? ''}`);
    return answer;
  } catch (err) {
    console.error('Razorpay call failed', method, path, err.message);
    throw new AppError(
      502,
      'PAYMENT_UNAVAILABLE',
      'The payment service did not answer. Please try again in a minute.',
    );
  }
}

export const createRazorpayOrder = ({ amountPaise, currency, receipt, notes }) =>
  call('POST', '/orders', { body: { amount: amountPaise, currency, receipt, notes } });
export const getPayment = (id) => call('GET', `/payments/${id}`);
export const listAttempts = async (razorpayOrderId) =>
  (await call('GET', `/orders/${razorpayOrderId}/payments`)).items;
export const capturePayment = ({ id, amount, currency }) =>
  call('POST', `/payments/${id}/capture`, { body: { amount, currency } });
/** The key makes Razorpay answer a repeated call with the first refund. */
export const createRefund = ({ paymentId, amountPaise, key }) =>
  call('POST', `/payments/${paymentId}/refund`, {
    body: { amount: amountPaise },
    headers: { 'X-Refund-Idempotency': key },
  });
export const getRefund = (id) => call('GET', `/refunds/${id}`);

function matches(secret, content, signature) {
  if (!secret || typeof signature !== 'string') return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(content).digest('hex'));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export const isCheckoutSignature = ({ razorpayOrderId, razorpayPaymentId, signature }) =>
  matches(keySecret(), `${razorpayOrderId}|${razorpayPaymentId}`, signature);
/** `rawBody` is what was sent, byte for byte. Parsed and written again, it no longer matches. */
export const isWebhookSignature = (rawBody, signature) =>
  matches(webhookSecret(), rawBody, signature);
