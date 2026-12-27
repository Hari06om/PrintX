import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { allowFrontend } from './config/cors.js';
import { isPage } from './config/pages.js';
import { webhook } from './controllers/payments.controller.js';
import { sameOrigin } from './middleware/auth.js';
import { errorHandler } from './middleware/errors.js';
import { forceHttps } from './middleware/https.js';
import { turnstileSecret } from './middleware/turnstile.js';
import { createApi } from './routes/index.js';
import { paymentsOn } from './services/razorpay.service.js';
import { AppError } from './utils/AppError.js';

// A changed file gets a new name, so browsers may keep these for a year. A missing one is a 404.
const ASSET_CACHE = { immutable: true, maxAge: '1y', fallthrough: false };

const TURNSTILE = 'https://challenges.cloudflare.com';

function securityPolicy() {
  const directives = {};
  const scripts = ["'self'"];
  const frames = ["'self'"];
  // Over plain http on localhost this rule would send every asset request to https.
  if (!process.env.APP_ORIGIN?.startsWith('https:')) directives.upgradeInsecureRequests = null;
  if (turnstileSecret()) {
    scripts.push(TURNSTILE);
    frames.push(TURNSTILE);
  }
  if (paymentsOn()) {
    scripts.push('https://checkout.razorpay.com');
    frames.push('https://api.razorpay.com', 'https://checkout.razorpay.com');
    directives.connectSrc = [
      "'self'",
      'https://api.razorpay.com',
      'https://lumberjack.razorpay.com',
    ];
  }
  if (scripts.length > 1) Object.assign(directives, { scriptSrc: scripts, frameSrc: frames });
  return { directives }; // added to the defaults of helmet
}

/** The API. With `frontendDir`, it also serves a finished frontend build from the same address. */
export function createApp({ frontendDir } = {}) {
  const app = express();
  app.set('trust proxy', 1); // Render sits in front of the app
  app.use(
    helmet({
      contentSecurityPolicy: securityPolicy(),
      // The checkout opens the page of a bank in a window and waits for its answer.
      crossOriginOpenerPolicy: {
        policy: paymentsOn() ? 'same-origin-allow-popups' : 'same-origin',
      },
    }),
  );
  app.use(forceHttps, allowFrontend());
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store'); // personal data must not stay on a shared computer
    next();
  });
  // Before the JSON parser: the signature covers the body exactly as it was sent.
  app.post('/api/payments/webhook', express.raw({ type: () => true, limit: '200kb' }), webhook);
  app.use(express.json({ limit: '50kb' }), cookieParser(), sameOrigin);

  app.use('/api', createApi());
  app.use('/api', () => {
    throw new AppError(404, 'NOT_FOUND', 'Unknown API route.');
  });

  if (frontendDir) {
    app.use(compression()); // only the public files below, never API answers
    app.use('/assets', express.static(path.join(frontendDir, 'assets'), ASSET_CACHE));
    app.use(express.static(frontendDir));
    // The app shows its own "not found" page; the status tells search engines the same.
    app.get('/{*path}', (req, res) =>
      res.status(isPage(req.path) ? 200 : 404).sendFile(path.join(frontendDir, 'index.html')),
    );
  }
  app.use(errorHandler);
  return app;
}
