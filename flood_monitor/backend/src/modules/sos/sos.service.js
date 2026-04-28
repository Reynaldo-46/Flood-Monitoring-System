import { query, withTransaction } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';
import { writeAuditLog } from '../../middleware/audit.js';

export const createSOS = async (userId, dto) => {
  const { rows: user } = await query(
    'SELECT full_name, phone_number, barangay_id FROM users WHERE id = $1',
    [userId]
  );

  const barangayId = dto.barangay_id || user[0]?.barangay_id || null;

  const { rows } = await query(
    `INSERT INTO sos_requests
       (user_id, barangay_id, lat, lng, message, victim_name, victim_contact)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING *`,
    [userId, barangayId, dto.lat, dto.lng,
     dto.message || null,
     user[0]?.full_name || null,
     user[0]?.phone_number || null]
  );

  await writeAuditLog({
    userId, action: 'SOS_CREATED',
    entityType: 'sos_requests', entityId: rows[0].id,
    after: { lat: dto.lat, lng: dto.lng, barangay_id: barangayId },
  });

  return rows[0];
};

export const getPending = async (requestingUser) => {
  let whereClause = `WHERE s.status IN ('PENDING','ACKNOWLEDGED','RESPONDING')`;
  const params    = [];

  if (requestingUser.role === 'RESCUE' && requestingUser.barangay_id) {
    whereClause += ` AND s.barangay_id = $1`;
    params.push(requestingUser.barangay_id);
  }

  const { rows } = await query(
    `SELECT s.*,
            u.full_name AS citizen_name,
            u.phone_number AS citizen_phone,
            b.name AS barangay_name,
            b.risk_level
     FROM sos_requests s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN barangays b ON b.id = s.barangay_id
     ${whereClause}
     ORDER BY s.created_at DESC`,
    params
  );
  return rows;
};

export const respondToSOS = async (rescueUserId, sosId) => {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE sos_requests
       SET status = 'RESPONDING',
           assigned_rescue_id = $1,
           responded_at = NOW()
       WHERE id = $2 AND status IN ('PENDING','ACKNOWLEDGED')
       RETURNING *`,
      [rescueUserId, sosId]
    );
    if (!rows.length) throw ApiError.notFound('SOS not found or already assigned');

    await writeAuditLog({
      userId: rescueUserId, action: 'SOS_RESPONDED',
      entityType: 'sos_requests', entityId: sosId,
    });

    return rows[0];
  });
};

export const completeRescue = async (rescueUserId, sosId) => {
  const { rows } = await query(
    `UPDATE sos_requests
     SET status = 'RESOLVED', resolved_at = NOW()
     WHERE id = $1 AND status = 'RESPONDING'
     RETURNING *`,
    [sosId]
  );
  if (!rows.length) throw ApiError.notFound('SOS not found or not in RESPONDING state');

  await writeAuditLog({
    userId: rescueUserId, action: 'SOS_RESCUE_COMPLETED',
    entityType: 'sos_requests', entityId: sosId,
  });

  return rows[0];
};

export const cancelSOS = async (userId, sosId) => {
  const { rows } = await query(
    `UPDATE sos_requests
     SET status = 'CANCELLED', resolved_at = NOW()
     WHERE id = $1 AND user_id = $2 AND status = 'PENDING'
     RETURNING *`,
    [sosId, userId]
  );
  if (!rows.length) throw ApiError.notFound('SOS not found or cannot be cancelled');
  return rows[0];
};

export const getMine = async (userId) => {
  const { rows } = await query(
    `SELECT s.*, b.name AS barangay_name
     FROM sos_requests s
     LEFT JOIN barangays b ON b.id = s.barangay_id
     WHERE s.user_id = $1
     ORDER BY s.created_at DESC
     LIMIT 20`,
    [userId]
  );
  return rows;
};