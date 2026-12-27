import { Router } from 'express';
import * as admin from '../controllers/admin.controller.js';
import * as payments from '../controllers/payments.controller.js';
import * as visits from '../controllers/visits.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  accountStatusSchema,
  adminShopSchema,
  checkId,
  moveShopkeeperSchema,
  newShopSchema,
  newShopkeeperSchema,
  validate,
} from '../validators.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));
router.param('id', checkId);

router.get('/shops', admin.listShops);
router.post('/shops', validate(newShopSchema), admin.createShop);
router.patch('/shops/:id', validate(adminShopSchema), admin.updateShop);
router.post('/shopkeepers', validate(newShopkeeperSchema), admin.createShopkeeper);
router.post('/shopkeepers/:id/reset-password', admin.resetPassword);
router.patch('/shopkeepers/:id/shop', validate(moveShopkeeperSchema), admin.moveShopkeeper);
router.get('/users', admin.listUsers);
router.patch('/users/:id/status', validate(accountStatusSchema), admin.setAccountStatus);
router.get('/shop-requests', admin.listShopRequests);
router.post('/shop-requests/:id/approve', admin.approveShopRequest);
router.post('/shop-requests/:id/decline', admin.declineShopRequest);
router.get('/orders', admin.listOrders);
router.get('/orders/summary', admin.orderSummary);
router.get('/payments', payments.listForAdmin);
router.get('/payments/summary', payments.summaryForAdmin);
router.get('/visits', visits.summary);

export default router;
