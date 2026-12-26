import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { RevokedSession } from '../models/RevokedSession.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const secret = () => process.env.JWT_SECRET;
const EIGHT_HOURS = 8 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  // The address counts too, in case NODE_ENV was forgotten on the host.
  secure:
    process.env.NODE_ENV === 'production' || Boolean(process.env.APP_ORIGIN?.startsWith('https:')),
});

/** The token says who someone is, never what they may do: that is read from the database. */
export function setSession(res, user) {
  const token = jwt.sign({ sub: String(user._id), v: user.tokenVersion ?? 0 }, secret(), {
    expiresIn: '8h',
    algorithm: 'HS256',
    jwtid: randomUUID(),
  });
  res.cookie('session', token, { ...cookieOptions(), maxAge: EIGHT_HOURS });
}

export const clearSession = (res) => res.clearCookie('session', cookieOptions());

const hashOf = (token) => createHash('sha256').update(token).digest('hex');
const loggedOut = (message = 'Please log in.') => new AppError(401, 'UNAUTHENTICATED', message);

function readToken(token) {
  try {
    return jwt.verify(token, secret(), { algorithms: ['HS256'] });
  } catch {
    throw loggedOut();
  }
}

/** The account behind a session as it is now. Refuses ended sessions and blocked accounts. */
export async function verifySession(token) {
  const { sub, v = 0, exp } = readToken(token);
  const sessionId = hashOf(token);
  const [user, revoked] = await Promise.all([
    User.findById(sub).select('role status shopId tokenVersion mustChangePassword').lean(),
    RevokedSession.exists({ _id: sessionId }),
  ]);
  if (!user || revoked) throw loggedOut();
  // Accounts made before these fields existed have neither.
  if ((user.status ?? 'active') !== 'active') {
    throw loggedOut('This account is blocked. Ask the campus admin.');
  }
  if ((user.tokenVersion ?? 0) !== v) throw loggedOut();
  return {
    id: String(user._id),
    role: user.role,
    shopId: user.shopId?.toString(),
    mustChangePassword: Boolean(user.mustChangePassword),
    sessionId,
    expiresAt: exp * 1000,
  };
}

/** Ends one session for good, so a copy of its cookie stops working too. Returns its id. */
export async function revokeSession(token) {
  let claims;
  try {
    claims = readToken(token);
  } catch {
    return null; // no valid session, so nothing to end
  }
  const _id = hashOf(token);
  await RevokedSession.updateOne(
    { _id },
    { expiresAt: new Date(claims.exp * 1000) },
    { upsert: true },
  );
  return _id;
}

/** Only for reading and replacing one's own account. Everything else uses requireAuth. */
export async function requireSession(req, _res, next) {
  req.user = await verifySession(req.cookies.session);
  next();
}

/** A temporary password opens nothing until its owner has replaced it. */
export function assertOwnPassword(user) {
  if (user.mustChangePassword) {
    throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Choose your own password first.');
  }
}

export async function requireAuth(req, _res, next) {
  const user = await verifySession(req.cookies.session);
  assertOwnPassword(user);
  req.user = user;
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
