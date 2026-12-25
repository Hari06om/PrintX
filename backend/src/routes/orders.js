import { Router } from 'express';
import * as orders from '../controllers/orders.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { fileLimiter, uploadLimiter } from '../middleware/limits.js';
import { uploadPdfField } from '../middleware/upload.js';
import { checkId, createOrderSchema, validate } from '../validators.js';

const router = Router();
router.use(requireAuth);
router.param('id', checkId);

const student = requireRole('student');
const shopkeeper = requireRole('shopkeeper');
const either = requireRole('student', 'shopkeeper');

// The order matters: check the user before accepting 10 MB from them.
router.post(
  '/',
  student,
  uploadLimiter,
  uploadPdfField,
  validate(createOrderSchema),
  orders.create,
);
router.get('/my', student, orders.listMine);
router.get('/:id', either, orders.getOne);
router.patch('/:id/cancel', student, orders.cancel);
router.get('/:id/receipt', either, orders.receipt);
router.get('/:id/receipt.pdf', either, orders.receiptPdf);
router.get('/:id/file', shopkeeper, fileLimiter, orders.file);

export default router;
