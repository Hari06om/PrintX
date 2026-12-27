import { Router } from 'express';
import * as payments from '../controllers/payments.controller.js';
import * as shop from '../controllers/shopAdmin.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  checkId,
  shopSettingsSchema,
  statusSchema,
  validate,
  verifyQrSchema,
} from '../validators.js';

const router = Router();
router.use(requireAuth, requireRole('shopkeeper'));
router.param('id', checkId);

router.get('/', shop.getShop);
router.patch('/', validate(shopSettingsSchema), shop.updateShop);
router.get('/orders', shop.listOrders);
router.post('/orders/verify-qr', validate(verifyQrSchema), shop.verifyQr);
router.patch('/orders/:id/status', validate(statusSchema), shop.updateStatus);
router.get('/payments', payments.listForShop);
router.get('/payments/summary', payments.summaryForShop);

export default router;
