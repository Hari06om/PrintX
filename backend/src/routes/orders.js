import { Router } from 'express';
import * as orders from '../controllers/orders.controller.js';
import * as payments from '../controllers/payments.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { fileLimiter, paymentLimiter, uploadLimiter } from '../middleware/limits.js';
import { uploadPdfField } from '../middleware/upload.js';
import { checkId, createOrderSchema, validate, verifyPaymentSchema } from '../validators.js';

const router = Router();
router.use(requireAuth);
router.param('id', checkId);

const student = requireRole('student');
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
router.post('/:id/payment', student, paymentLimiter, payments.start);
router.post(
  '/:id/payment/verify',
  student,
  paymentLimiter,
  validate(verifyPaymentSchema),
  payments.verify,
);
router.post('/:id/payment/check', student, paymentLimiter, payments.check);
router.get('/:id/receipt', either, orders.receipt);
router.get('/:id/receipt.pdf', either, fileLimiter, orders.receiptPdf);
router.get('/:id/file', either, fileLimiter, orders.file);

export default router;
