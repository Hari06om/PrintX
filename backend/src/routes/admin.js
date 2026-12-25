import { Router } from 'express';
import * as admin from '../controllers/admin.controller.js';
import * as visits from '../controllers/visits.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { checkId, newShopSchema, newShopkeeperSchema, validate } from '../validators.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));
router.param('id', checkId);

router.get('/shops', admin.listShops);
router.post('/shops', validate(newShopSchema), admin.createShop);
router.post('/shopkeepers', validate(newShopkeeperSchema), admin.createShopkeeper);
router.post('/shopkeepers/:id/reset-password', admin.resetPassword);
router.get('/visits', visits.summary);

export default router;
