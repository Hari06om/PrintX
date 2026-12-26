import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { requireSession } from '../middleware/auth.js';
import { honeypot } from '../middleware/honeypot.js';
import {
  loginLimiter,
  loginNetworkLimiter,
  passwordLimiter,
  signUpLimiter,
} from '../middleware/limits.js';
import { turnstile } from '../middleware/turnstile.js';
import {
  loginSchema,
  passwordSchema,
  registerSchema,
  registerShopSchema,
  validate,
} from '../validators.js';

const router = Router();

const signUp = (schema) => [signUpLimiter, loginLimiter, honeypot, validate(schema), turnstile];
router.post('/register', signUp(registerSchema), auth.register);
router.post('/register-shop', signUp(registerShopSchema), auth.registerShop);
router.post('/login', loginNetworkLimiter, loginLimiter, validate(loginSchema), auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireSession, auth.me);
router.post(
  '/password',
  requireSession,
  passwordLimiter,
  validate(passwordSchema),
  auth.changePassword,
);

export default router;
