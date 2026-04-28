import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sosLimiter } from '../../middleware/rateLimiter.js';
import * as service from './sos.service.js';
import Joi from 'joi';

const router = Router();
router.use(authenticate);

const createSchema = Joi.object({
  lat:          Joi.number().min(-90).max(90).required(),
  lng:          Joi.number().min(-180).max(180).required(),
  message:      Joi.string().max(500).optional(),
  barangay_id:  Joi.string().uuid().optional(),
});

router.post('/',
  authorize('CITIZEN'),
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const data = await service.createSOS(req.user.id, req.body);
    res.status(201).json({ success: true, data });
  })
);

router.get('/mine',
  authorize('CITIZEN'),
  asyncHandler(async (req, res) => {
    const data = await service.getMine(req.user.id);
    res.json({ success: true, data });
  })
);

router.get('/pending',
  authorize('RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const data = await service.getPending(req.user);
    res.json({ success: true, data });
  })
);

router.patch('/:id/respond',
  authorize('RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const data = await service.respondToSOS(req.user.id, req.params.id);
    res.json({ success: true, data });
  })
);

router.patch('/:id/complete',
  authorize('RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const data = await service.completeRescue(req.user.id, req.params.id);
    res.json({ success: true, data });
  })
);

router.patch('/:id/cancel',
  authorize('CITIZEN'),
  asyncHandler(async (req, res) => {
    const data = await service.cancelSOS(req.user.id, req.params.id);
    res.json({ success: true, data });
  })
);

export default router;