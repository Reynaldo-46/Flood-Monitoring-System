import { Router } from 'express';
import { query } from '../../config/db.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/authorize.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { writeAuditLog } from '../../middleware/audit.js';
import bcrypt from 'bcrypt';
import Joi from 'joi';
import { validate } from '../../middleware/validate.js';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'SUPER_ADMIN'));

const createSchema = Joi.object({
  email:        Joi.string().email().required(),
  password:     Joi.string().min(8).required(),
  full_name:    Joi.string().min(2).max(255).required(),
  role:         Joi.string().valid('ADMIN','RESCUE','SUPER_ADMIN').required(),
  barangay:     Joi.string().max(100).optional().allow('', null),
  phone_number: Joi.string().max(20).optional().allow('', null),
});

const updateSchema = Joi.object({
  full_name:    Joi.string().min(2).max(255).optional(),
  role:         Joi.string().valid('ADMIN','RESCUE','SUPER_ADMIN').optional(),
  barangay:     Joi.string().max(100).optional().allow('', null),
  phone_number: Joi.string().max(20).optional().allow('', null),
  is_active:    Joi.boolean().optional(),
  password:     Joi.string().min(8).optional(),
}).min(1);

router.get('/', asyncHandler(async (req, res) => {
  const role      = req.query.role || null;
  const barangay  = req.query.barangay || null;
  const search    = req.query.search || null;
  const page      = Math.max(1, parseInt(req.query.page  || '1',  10));
  const limit     = Math.min(100, parseInt(req.query.limit || '20', 10));
  const offset    = (page - 1) * limit;

  let where   = ['1=1'];
  const params = [];
  let pi = 1;

  if (role) {
    where.push(`u.role = $${pi++}::user_role`);
    params.push(role);
  }
  if (search) {
    where.push(`(u.email ILIKE $${pi} OR u.full_name ILIKE $${pi})`);
    params.push(`%${search}%`); pi++;
  }
  if (barangay) {
    where.push(`b.name ILIKE $${pi++}`);
    params.push(`%${barangay}%`);
  }

  const whereStr = where.join(' AND ');

  const { rows: countRows } = await query(
    `SELECT COUNT(*) FROM users u LEFT JOIN barangays b ON b.id = u.barangay_id WHERE ${whereStr}`,
    params
  );

  const { rows } = await query(
    `SELECT u.id, u.email, u.full_name, u.role, u.phone_number,
            u.is_active, u.created_at,
            b.name AS barangay_name, b.risk_level
     FROM users u
     LEFT JOIN barangays b ON b.id = u.barangay_id
     WHERE ${whereStr}
     ORDER BY u.created_at DESC
     LIMIT $${pi} OFFSET $${pi+1}`,
    [...params, limit, offset]
  );

  res.json({
    success: true,
    data:    rows,
    meta: {
      total:  parseInt(countRows[0].count),
      page,
      limit,
      pages:  Math.ceil(parseInt(countRows[0].count) / limit),
    },
  });
}));

router.get('/stats', asyncHandler(async (_req, res) => {
  const [byRole, byBarangay, sosStats, sosByBarangay, sosTimeline] = await Promise.all([
    query(`
      SELECT role, COUNT(*) AS count, COUNT(*) FILTER (WHERE is_active) AS active
      FROM users GROUP BY role ORDER BY count DESC
    `),
    query(`
      SELECT b.name AS barangay, b.risk_level,
             COUNT(u.id) AS total_users,
             COUNT(u.id) FILTER (WHERE u.role = 'RESCUE') AS rescuers,
             COUNT(u.id) FILTER (WHERE u.role = 'CITIZEN') AS residents
      FROM barangays b
      LEFT JOIN users u ON u.barangay_id = b.id
      GROUP BY b.id, b.name, b.risk_level
      ORDER BY total_users DESC
    `),
    query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'PENDING')    AS pending,
        COUNT(*) FILTER (WHERE status = 'RESPONDING') AS responding,
        COUNT(*) FILTER (WHERE status = 'RESOLVED')   AS resolved,
        COUNT(*) FILTER (WHERE status = 'CANCELLED')  AS cancelled,
        ROUND(AVG(EXTRACT(EPOCH FROM (responded_at - created_at))/60) FILTER (WHERE responded_at IS NOT NULL), 1) AS avg_response_min
      FROM sos_requests
    `),
    query(`
      SELECT b.name AS barangay, b.risk_level,
             COUNT(s.id) AS total_sos,
             COUNT(s.id) FILTER (WHERE s.status = 'RESOLVED') AS resolved
      FROM barangays b
      LEFT JOIN sos_requests s ON s.barangay_id = b.id
      GROUP BY b.id, b.name, b.risk_level
      ORDER BY total_sos DESC
      LIMIT 10
    `),
    query(`
      SELECT DATE(created_at AT TIME ZONE 'Asia/Manila') AS date,
             COUNT(*) AS total,
             COUNT(*) FILTER (WHERE status = 'RESOLVED') AS resolved
      FROM sos_requests
      WHERE created_at >= NOW() - INTERVAL '30 days'
      GROUP BY date ORDER BY date ASC
    `),
  ]);

  res.json({
    success: true,
    data: {
      by_role:       byRole.rows,
      by_barangay:   byBarangay.rows,
      sos_stats:     sosStats.rows[0],
      sos_barangay:  sosByBarangay.rows,
      sos_timeline:  sosTimeline.rows,
    },
  });
}));

router.post('/', validate(createSchema), asyncHandler(async (req, res) => {
  const { email, password, full_name, role, barangay, phone_number } = req.body;

  const { rows: existing } = await query(
    'SELECT id FROM users WHERE email = $1', [email.toLowerCase()]
  );
  if (existing.length) throw ApiError.conflict('Email already registered');

  const hash = await bcrypt.hash(password, 12);

  let barangayId = null;
  if (barangay?.trim()) {
    const { rows: brgy } = await query(
      'SELECT id FROM barangays WHERE name ILIKE $1 LIMIT 1', [barangay.trim()]
    );
    if (brgy.length) barangayId = brgy[0].id;
  }

  const { rows } = await query(
    `INSERT INTO users (email, password_hash, full_name, role, barangay_id, phone_number)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING id, email, full_name, role, is_active, created_at`,
    [email.toLowerCase(), hash, full_name, role, barangayId, phone_number || null]
  );

  await writeAuditLog({
    userId: req.user.id, action: 'USER_CREATED',
    entityType: 'users', entityId: rows[0].id,
    after: { email, role, barangay },
  });

  res.status(201).json({ success: true, data: rows[0] });
}));

router.patch('/:id', validate(updateSchema), asyncHandler(async (req, res) => {
  const { password, barangay, ...rest } = req.body;

  if (req.params.id === req.user.id && rest.role) {
    throw ApiError.forbidden('Cannot change your own role');
  }

  const updates = { ...rest };

  if (password) {
    updates.password_hash = await bcrypt.hash(password, 12);
  }

  if (barangay !== undefined) {
    if (barangay) {
      const { rows: brgy } = await query(
        'SELECT id FROM barangays WHERE name ILIKE $1 LIMIT 1', [barangay]
      );
      updates.barangay_id = brgy[0]?.id || null;
    } else {
      updates.barangay_id = null;
    }
  }

  const fields = Object.keys(updates);
  if (!fields.length) throw ApiError.badRequest('Nothing to update');

  const set    = fields.map((f, i) => `${f} = $${i + 2}`).join(', ');
  const values = Object.values(updates);

  const { rows } = await query(
    `UPDATE users SET ${set}, updated_at = NOW()
     WHERE id = $1 RETURNING id, email, full_name, role, is_active`,
    [req.params.id, ...values]
  );
  if (!rows.length) throw ApiError.notFound('User not found');

  await writeAuditLog({
    userId: req.user.id, action: 'USER_UPDATED',
    entityType: 'users', entityId: req.params.id,
    after: rest,
  });

  res.json({ success: true, data: rows[0] });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) {
    throw ApiError.forbidden('Cannot deactivate your own account');
  }
  await query(
    'UPDATE users SET is_active = FALSE WHERE id = $1', [req.params.id]
  );
  await writeAuditLog({
    userId: req.user.id, action: 'USER_DEACTIVATED',
    entityType: 'users', entityId: req.params.id,
  });
  res.json({ success: true, message: 'User deactivated' });
}));

export default router;