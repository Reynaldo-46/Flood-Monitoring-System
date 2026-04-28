import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/authorize.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './alerts.service.js';

const router = Router();
router.use(authenticate);

router.get('/active',
  authorize('CITIZEN','RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (_req, res) => {
    const data = await service.getActive();
    res.json({ success: true, data });
  })
);

router.get('/history',
  authorize('RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const data = await service.getHistory(req.query);
    res.json({ success: true, data });
  })
);

router.patch('/:id/resolve',
  authorize('ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const data = await service.resolveAlert(req.params.id, req.user.id, req.body.notes);
    if (!data) throw { statusCode: 404, message: 'Active alert not found' };
    res.json({ success: true, data });
  })
);

export default router;