import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { honeypot } from '../middleware/honeypot.js';
import { loginLimiter, passwordLimiter, signUpLimiter } from '../middleware/limits.js';
import { loginSchema, passwordSchema, registerSchema, validate } from '../validators.js';

const router = Router();

router.post(
  '/register',
  signUpLimiter,
  loginLimiter,
  honeypot,
  validate(registerSchema),
  auth.register,
);
router.post('/login', loginLimiter, validate(loginSchema), auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);
router.post(
  '/password',
  requireAuth,
  passwordLimiter,
  validate(passwordSchema),
  auth.changePassword,
);

export default router;
