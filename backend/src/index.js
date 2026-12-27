import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createApp } from './app.js';
import { connectDb, disconnectDb } from './config/db.js';
import { loadEnv } from './config/env.js';
import { turnstileSecret } from './middleware/turnstile.js';
import { cleanup, expiryDays } from './scripts/cleanup.js';
import { tidyPayments } from './services/payment.service.js';
import { isTestMode, paymentsOn } from './services/razorpay.service.js';
import { scannerHost } from './services/scan.service.js';
import { startSockets } from './socket.js';

const SIX_HOURS = 6 * 60 * 60 * 1000;

/** `--frontend <folder>` also serves a built frontend. Without it this is only an API. */
function readFrontendDir() {
  const { values } = parseArgs({ options: { frontend: { type: 'string' } } });
  if (!values.frontend) return undefined;
  const dir = path.resolve(values.frontend);
  if (!existsSync(path.join(dir, 'index.html'))) {
    throw new Error(`No frontend build in ${dir}. Run "npm run build" first.`);
  }
  return dir;
}

function warnAboutGaps() {
  if (!turnstileSecret()) {
    console.warn('TURNSTILE_SECRET_KEY is not set: sign-up runs without the bot check.');
  }
  if (!scannerHost()) console.warn('CLAMAV_HOST is not set: uploads are not scanned for viruses.');
  if (!paymentsOn()) console.warn('RAZORPAY_KEY_ID is not set: payment is at the counter only.');
  else if (isTestMode()) console.warn('Razorpay runs with test keys: no real money is moved.');
  if (!expiryDays()) {
    console.warn('ORDER_EXPIRY_DAYS is not set: forgotten orders and their files are kept.');
  }
}

export async function start() {
  const env = loadEnv();
  const frontendDir = readFrontendDir();
  if (env.NODE_ENV === 'production') warnAboutGaps();
  await connectDb(env.MONGODB_URI);
  const server = createServer(createApp({ frontendDir }));
  const io = startSockets(server);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(env.PORT, resolve);
  });
  console.log(`PrintX API is running on port ${env.PORT}`);

  // Closes forgotten orders, and retries failed file deletes as the privacy policy promises.
  const tidy = async () => {
    await cleanup().catch((err) => console.error('Cleanup failed', err.message));
    await tidyPayments().catch((err) => console.error('Payment check failed', err.message));
  };
  tidy();
  const timer = setInterval(tidy, SIX_HOURS);

  // Render sends SIGTERM on each deploy: finish open requests, then leave.
  const stop = async () => {
    clearInterval(timer);
    await io.close(); // also closes the HTTP server
    await disconnectDb();
  };
  process.once('SIGTERM', () => stop().then(() => process.exit(0)));
  process.once('SIGINT', () => stop().then(() => process.exit(0)));
}

if (process.argv[1] === import.meta.filename) {
  start().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
