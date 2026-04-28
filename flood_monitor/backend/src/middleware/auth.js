import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized();

  const token = header.slice(7);
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw ApiError.unauthorized('Token invalid or expired');
  }

  const { rows } = await query(
    'SELECT id, email, role, is_active FROM users WHERE id = $1',
    [payload.sub]
  );

  if (!rows.length || !rows[0].is_active) {
    throw ApiError.unauthorized('Account not found or deactivated');
  }

  req.user = rows[0];
  next();
});

export const authenticateCamera = asyncHandler(async (req, _res, next) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) throw ApiError.unauthorized('Missing API key');

  const { rows } = await query(
    `SELECT id, camera_code, is_active
     FROM cameras
     WHERE camera_code = $1 AND is_active = TRUE`,
    ['CAM-LUMBAN-01']
  );

  if (!rows.length) throw ApiError.unauthorized('Camera not found');

  req.camera = rows[0];
  next();
});