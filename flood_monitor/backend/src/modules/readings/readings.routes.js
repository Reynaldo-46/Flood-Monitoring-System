import { Router } from 'express';
import { authenticate, authenticateCamera } from '../../middleware/auth.js';
import { authorize } from '../../middleware/authorize.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { query } from '../../config/db.js';
import * as service from './readings.service.js';
import Joi from 'joi';

const router = Router();

const ingestSchema = Joi.object({
  camera_code:       Joi.string().required(),
  water_level_m:     Joi.number().required(),
  flood_level:       Joi.string().valid('NORMAL','MONITOR','ALERT','EVACUATION','CRITICAL').required(),
  waterline_pixel_y: Joi.number().integer().optional(),
  confidence:        Joi.number().min(0).max(1).optional(),
  captured_at:       Joi.string().isoDate().optional(),
});

router.post('/ingest',
  authenticateCamera,
  validate(ingestSchema),
  asyncHandler(async (req, res) => {
    const data = await service.ingestReading(null, req.body);
    res.status(201).json({ success: true, data });
  })
);

router.get('/:cameraId/latest',
  authenticate,
  authorize('CITIZEN','RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const data = await service.getLatest(req.params.cameraId);
    res.json({ success: true, data });
  })
);

router.get('/:cameraId/history',
  authenticate,
  authorize('RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const limit  = Math.min(100, parseInt(req.query.limit  || '48', 10));
    const offset = Math.max(0,   parseInt(req.query.offset || '0',  10));
    const { rows } = await query(
      `SELECT * FROM water_level_readings
       WHERE camera_id = $1
       ORDER BY captured_at DESC
       LIMIT $2 OFFSET $3`,
      [req.params.cameraId, limit, offset]
    );
    res.json({ success: true, data: rows });
  })
);

router.get('/:cameraId/trend',
  authenticate,
  authorize('CITIZEN','RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT water_level_m, captured_at, flood_level
       FROM water_level_readings
       WHERE camera_id = $1
       ORDER BY captured_at DESC
       LIMIT 5`,
      [req.params.cameraId]
    );

    if (rows.length < 2) {
      return res.json({ success: true, data: { trend: 'STABLE', delta_m: 0 } });
    }

    const latest   = parseFloat(rows[0].water_level_m);
    const previous = parseFloat(rows[rows.length - 1].water_level_m);
    const delta    = parseFloat((latest - previous).toFixed(3));
    const trend    = delta > 0.02 ? 'RISING' : delta < -0.02 ? 'FALLING' : 'STABLE';

    res.json({ success: true, data: { trend, delta_m: delta, latest, previous } });
  })
);

router.get('/:cameraId/rate-of-rise',
  authenticate,
  authorize('CITIZEN','RESCUE','ADMIN','SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT water_level_m, captured_at
       FROM water_level_readings
       WHERE camera_id = $1
         AND captured_at >= NOW() - INTERVAL '1 hour'
       ORDER BY captured_at ASC
       LIMIT 20`,
      [req.params.cameraId]
    );

    if (rows.length < 2) {
      return res.json({ success: true, data: { rate_per_hour: 0, trend: 'STABLE' } });
    }

    const first  = rows[0];
    const last   = rows[rows.length - 1];
    const hours  = (new Date(last.captured_at) - new Date(first.captured_at)) / 3600000;
    const delta  = last.water_level_m - first.water_level_m;
    const rate   = hours > 0 ? parseFloat((delta / hours).toFixed(3)) : 0;

    res.json({
      success: true,
      data: {
        rate_per_hour: rate,
        trend:         rate > 0.05 ? 'RISING' : rate < -0.05 ? 'FALLING' : 'STABLE',
        from_level:    parseFloat(first.water_level_m),
        to_level:      parseFloat(last.water_level_m),
        period_hours:  parseFloat(hours.toFixed(2)),
      },
    });
  })
);

export default router;