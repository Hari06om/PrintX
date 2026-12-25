import { AppError } from '../utils/AppError.js';

/** On an https site, plain http pages move to https and plain http writes are refused. */
export function forceHttps(req, res, next) {
  const siteIsHttps = process.env.APP_ORIGIN?.startsWith('https:');
  // The host checks /api/health from inside its own network, over http.
  if (!siteIsHttps || req.secure || req.path === '/api/health') return next();
  if (req.method === 'GET' || req.method === 'HEAD') {
    return res.redirect(301, `https://${req.host}${req.originalUrl}`);
  }
  throw new AppError(403, 'HTTPS_REQUIRED', 'Use the https address of this site.');
}
