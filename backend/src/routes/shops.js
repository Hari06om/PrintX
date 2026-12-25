import { Router } from 'express';
import * as shops from '../controllers/shops.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { checkId } from '../validators.js';

const router = Router();
router.param('id', checkId);

router.get('/', requireAuth, shops.list);
router.get('/:id', requireAuth, shops.getOne);

export default router;
