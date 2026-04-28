import { Router } from 'express';
import * as controller from './evacuation.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/authorize.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { query } from '../../config/db.js';
import { createSchema, updateSchema } from './evacuation.schema.js';
import Joi from 'joi';

const router = Router();
router.use(authenticate);

router.get('/recommend',
  authorize('CITIZEN','RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const { lat, lng } = req.query;
    if (!lat || !lng) {
      return res.status(400).json({ success: false, message: 'lat and lng are required' });
    }
    const { rows } = await query(
      `SELECT ec.*,
              b.name AS barangay_name,
              ROUND((
                6371000 * acos(
                  LEAST(1.0, cos(radians($1)) * cos(radians(ec.lat)) *
                  cos(radians(ec.lng) - radians($2)) +
                  sin(radians($1)) * sin(radians(ec.lat)))
                )
              )::numeric, 0) AS distance_m,
              (ec.capacity_total - ec.capacity_current) AS available_slots
       FROM evacuation_centers ec
       LEFT JOIN barangays b ON b.id = ec.barangay_id
       WHERE ec.is_open = TRUE
         AND ec.capacity_current < ec.capacity_total
       ORDER BY distance_m ASC
       LIMIT 5`,
      [parseFloat(lat), parseFloat(lng)]
    );
    res.json({ success: true, data: rows });
  })
);

router.get('/',
  authorize('CITIZEN','RESCUE','ADMIN','SUPER_ADMIN'),
  controller.getAll
);

router.get('/nearest',
  authorize('CITIZEN','RESCUE','ADMIN','SUPER_ADMIN'),
  validate(Joi.object({
    lat:   Joi.number().min(-90).max(90).required(),
    lng:   Joi.number().min(-180).max(180).required(),
    limit: Joi.number().integer().min(1).max(20).optional(),
    open:  Joi.string().valid('true','false').optional(),
  }), 'query'),
  controller.getNearest
);

router.post('/',
  authorize('ADMIN','SUPER_ADMIN'),
  validate(createSchema),
  controller.create
);

router.patch('/:id',
  authorize('ADMIN','SUPER_ADMIN'),
  validate(updateSchema),
  controller.update
);

export default router;