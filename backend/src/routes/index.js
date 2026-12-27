import { Router } from 'express';
import { count } from '../controllers/visits.controller.js';
import { visitLimiter } from '../middleware/limits.js';
import { validate, visitSchema } from '../validators.js';
import admin from './admin.js';
import auth from './auth.js';
import orders from './orders.js';
import payments from './payments.js';
import shopAdmin from './shopAdmin.js';
import shops from './shops.js';

export function createApi() {
  const api = Router();
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.post('/visits', visitLimiter, validate(visitSchema), count);
  api.use('/auth', auth);
  api.use('/shops', shops);
  api.use('/orders', orders);
  api.use('/payments', payments);
  api.use('/shop', shopAdmin);
  api.use('/admin', admin);
  return api;
}
