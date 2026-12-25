import jwt from 'jsonwebtoken';
import { AppError } from '../utils/AppError.js';

const secret = () => process.env.JWT_SECRET;
const EIGHT_HOURS = 8 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  secure: process.env.NODE_ENV === 'production',
});

export function setSession(res, user) {
  const token = jwt.sign(
    { sub: String(user._id), role: user.role, shopId: user.shopId?.toString() },
    secret(),
    { expiresIn: '8h', algorithm: 'HS256' },
  );
  res.cookie('session', token, { ...cookieOptions(), maxAge: EIGHT_HOURS });
}

export const clearSession = (res) => res.clearCookie('session', cookieOptions());

export function verifySession(token) {
  const p = jwt.verify(token, secret(), { algorithms: ['HS256'] });
  return { id: p.sub, role: p.role, shopId: p.shopId };
}

export function requireAuth(req, _res, next) {
  try {
    req.user = verifySession(req.cookies.session);
  } catch {
    throw new AppError(401, 'UNAUTHENTICATED', 'Please log in.');
  }
  next();
}

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this.');
    }
    next();
  };

// CSRF: a browser always sends Origin on cross-site writes.
export function sameOrigin(req, _res, next) {
  const origin = req.get('origin');
  const isRead = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (!isRead && origin && origin !== process.env.APP_ORIGIN) {
    throw new AppError(403, 'BAD_ORIGIN', 'Request blocked.');
  }
  next();
}
