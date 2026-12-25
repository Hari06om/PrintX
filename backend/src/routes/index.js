import { Router } from 'express';
import { count } from '../controllers/visits.controller.js';
import { visitLimiter } from '../middleware/limits.js';
import { serveLocalFile } from '../services/storage.local.js';
import { validate, visitSchema } from '../validators.js';
import admin from './admin.js';
import auth from './auth.js';
import orders from './orders.js';
import shopAdmin from './shopAdmin.js';
import shops from './shops.js';

export function createApi() {
  const api = Router();
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.post('/visits', visitLimiter, validate(visitSchema), count);
  api.use('/auth', auth);
  api.use('/shops', shops);
  api.use('/orders', orders);
  api.use('/shop', shopAdmin);
  api.use('/admin', admin);
  if (process.env.STORAGE_DRIVER === 'local') api.get('/local-files/:name', serveLocalFile);
  return api;
}
