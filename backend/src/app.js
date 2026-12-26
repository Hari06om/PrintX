import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { allowFrontend } from './config/cors.js';
import { isPage } from './config/pages.js';
import { sameOrigin } from './middleware/auth.js';
import { errorHandler } from './middleware/errors.js';
import { forceHttps } from './middleware/https.js';
import { turnstileSecret } from './middleware/turnstile.js';
import { createApi } from './routes/index.js';
import { AppError } from './utils/AppError.js';

// A changed file gets a new name, so browsers may keep these for a year. A missing one is a 404.
const ASSET_CACHE = { immutable: true, maxAge: '1y', fallthrough: false };

const TURNSTILE = 'https://challenges.cloudflare.com';

function securityPolicy() {
  const directives = {};
  // Over plain http on localhost this rule would send every asset request to https.
  if (!process.env.APP_ORIGIN?.startsWith('https:')) directives.upgradeInsecureRequests = null;
  if (turnstileSecret()) {
    directives.scriptSrc = ["'self'", TURNSTILE];
    directives.frameSrc = ["'self'", TURNSTILE];
  }
  return { directives }; // added to the defaults of helmet
}

/** The API. With `frontendDir`, it also serves a finished frontend build from the same address. */
export function createApp({ frontendDir } = {}) {
  const app = express();
  app.set('trust proxy', 1); // Render sits in front of the app
  app.use(helmet({ contentSecurityPolicy: securityPolicy() }));
  app.use(forceHttps, allowFrontend());
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store'); // personal data must not stay on a shared computer
    next();
  });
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
