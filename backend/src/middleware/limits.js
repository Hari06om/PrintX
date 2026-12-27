import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

const reply = (_req, res) =>
  res.status(429).json({
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Wait a few minutes.' },
  });

const common = { handler: reply, standardHeaders: 'draft-8', legacyHeaders: false };

// Campus Wi-Fi shares one IP, so this is high enough for several classes. It stops a script that
// changes the email each time.
export const loginNetworkLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 300,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
});

// The strict limit is per IP + email, so one person's mistakes do not lock out the campus.
export const loginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) =>
    `${ipKeyGenerator(req.ip)}:${String(req.body?.email ?? '')
      .trim()
      .toLowerCase()
      .slice(0, 120)}`, // kept in memory, and not validated yet
});

// High enough for a class on campus Wi-Fi, low enough to stop a script.
export const signUpLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 60,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
});

export const visitLimiter = rateLimit({
  ...common,
  windowMs: 10 * 60 * 1000,
  limit: 1000,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
});

// These run after requireAuth.
export const passwordLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.user.id,
});

export const paymentLimiter = rateLimit({
  ...common,
  windowMs: 10 * 60 * 1000,
  limit: 40,
  keyGenerator: (req) => req.user.id,
});

export const uploadLimiter = rateLimit({
  ...common,
  windowMs: 10 * 60 * 1000,
  limit: 15,
  keyGenerator: (req) => req.user.id,
});

export const fileLimiter = rateLimit({
  ...common,
  windowMs: 10 * 60 * 1000,
  limit: 200,
  keyGenerator: (req) => req.user.id,
});
