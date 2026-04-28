import * as service from './sos.service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const data = await service.createSOS(req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

export const getPending = asyncHandler(async (_req, res) => {
  const data = await service.getPending();
  res.json({ success: true, data });
});

export const respond = asyncHandler(async (req, res) => {
  const data = await service.respondToSOS(req.user.id, req.params.id);
  res.json({ success: true, data });
});

export const resolve = asyncHandler(async (req, res) => {
  const data = await service.resolvesSOS(req.params.id);
  res.json({ success: true, data });
});

export const getMine = asyncHandler(async (req, res) => {
  const { rows } = await import('../../config/db.js').then(m =>
    m.query(
      `SELECT * FROM sos_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [req.user.id]
    )
  );
  res.json({ success: true, data: rows });
});