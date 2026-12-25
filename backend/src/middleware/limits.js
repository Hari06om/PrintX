import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

const reply = (_req, res) =>
  res.status(429).json({
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Wait a few minutes.' },
  });

const common = { handler: reply, standardHeaders: 'draft-8', legacyHeaders: false };

// Campus Wi-Fi shares one IP, so login is limited per IP + email, not per IP.
export const loginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) =>
    `${ipKeyGenerator(req.ip)}:${String(req.body?.email ?? '')
      .trim()
      .toLowerCase()}`,
});

// These two run after requireAuth.
export const passwordLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.user.id,
});

export const uploadLimiter = rateLimit({
  ...common,
  windowMs: 10 * 60 * 1000,
  limit: 15,
  keyGenerator: (req) => req.user.id,
});
