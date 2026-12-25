import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { allowFrontend } from './config/cors.js';
import { sameOrigin } from './middleware/auth.js';
import { errorHandler } from './middleware/errors.js';
import { forceHttps } from './middleware/https.js';
import { createApi } from './routes/index.js';
import { AppError } from './utils/AppError.js';

/** The API. With `frontendDir`, it also serves a finished frontend build from the same address. */
export function createApp({ frontendDir } = {}) {
  const app = express();
  const https = process.env.APP_ORIGIN?.startsWith('https:');
  app.set('trust proxy', 1); // Render sits in front of the app
  app.use(
    helmet({
      // Over plain http on localhost this rule would send every asset request to https.
      contentSecurityPolicy: https ? undefined : { directives: { upgradeInsecureRequests: null } },
    }),
  );
  app.use(forceHttps, allowFrontend());
  app.use(express.json({ limit: '50kb' }), cookieParser(), sameOrigin);

  app.use('/api', createApi());
  app.use('/api', () => {
    throw new AppError(404, 'NOT_FOUND', 'Unknown API route.');
  });

  if (frontendDir) {
    app.use(express.static(frontendDir));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(frontendDir, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
