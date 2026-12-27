import { Router } from 'express';
import * as payments from '../controllers/payments.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

// The student's own history. The webhook is in app.js, because it needs the unparsed body.
const router = Router();
router.use(requireAuth, requireRole('student'));
router.get('/my', payments.listMine);
router.get('/my/summary', payments.summaryMine);

export default router;
