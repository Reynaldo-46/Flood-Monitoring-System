import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';

const signTokens = (userId, role) => ({
  accessToken: jwt.sign(
    { sub: userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  ),
  refreshToken: jwt.sign(
    { sub: userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN }
  ),
});

export const register = async (dto) => {
  const { rows: existing } = await query(
    'SELECT id FROM users WHERE email = $1',
    [dto.email.toLowerCase()]
  );
  if (existing.length) throw ApiError.conflict('Email already registered');

  const hash = await bcrypt.hash(dto.password, 12);

  const phone = dto.phone_number?.trim() || null;

  let barangayId = null;
  if (dto.barangay && dto.barangay.trim()) {
    const { rows: brgy } = await query(
      'SELECT id FROM barangays WHERE name ILIKE $1 LIMIT 1',
      [dto.barangay.trim()]
    );
    if (brgy.length) barangayId = brgy[0].id;
  }

  const { rows } = await query(
    `INSERT INTO users (email, password_hash, full_name, barangay_id, phone_number)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, email, role, full_name, created_at`,
    [dto.email.toLowerCase(), hash, dto.full_name, barangayId, phone]
  );

  const user = rows[0];
  return { user, ...signTokens(user.id, user.role) };
};

export const login = async (dto) => {
  const { rows } = await query(
    'SELECT id, email, role, password_hash, full_name, is_active FROM users WHERE email = $1',
    [dto.email.toLowerCase()]
  );
  const user = rows[0];
  if (!user)           throw ApiError.unauthorized('Invalid credentials');
  if (!user.is_active) throw ApiError.forbidden('Account deactivated');

  const valid = await bcrypt.compare(dto.password, user.password_hash);
  if (!valid) throw ApiError.unauthorized('Invalid credentials');

  const { password_hash: _, ...safeUser } = user;
  return { user: safeUser, ...signTokens(user.id, user.role) };
};

export const refresh = async (token) => {
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch {
    throw ApiError.unauthorized('Invalid refresh token');
  }
  if (payload.type !== 'refresh') throw ApiError.unauthorized();

  const { rows } = await query(
    'SELECT id, role, is_active FROM users WHERE id = $1',
    [payload.sub]
  );
  if (!rows.length || !rows[0].is_active) throw ApiError.unauthorized();
  return signTokens(rows[0].id, rows[0].role);
};

export const updateFcmToken = async (userId, fcmToken) => {
  await query(
    'UPDATE users SET fcm_token = $1, updated_at = NOW() WHERE id = $2',
    [fcmToken, userId]
  );
};