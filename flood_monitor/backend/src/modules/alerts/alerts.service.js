import { query, withTransaction } from '../../config/db.js';
import { writeAuditLog } from '../../middleware/audit.js';

const SIREN_LEVELS = new Set(['MONITOR', 'ALERT', 'EVACUATION', 'CRITICAL']);
const SMS_LEVELS   = new Set(['EVACUATION', 'CRITICAL']);

const ESCALATION_MAP = {
  MONITOR:    ['ADMIN', 'SUPER_ADMIN', 'RESCUE'],
  ALERT:      ['ADMIN', 'SUPER_ADMIN', 'RESCUE'],
  EVACUATION: ['ADMIN', 'SUPER_ADMIN', 'RESCUE', 'CITIZEN'],
  CRITICAL:   ['ADMIN', 'SUPER_ADMIN', 'RESCUE', 'CITIZEN'],
};

const buildMessages = (level) => ({
  responder: `Action Required: Please prepare for deployment/rescue operations. Water level has reached ${level} level.`,
  resident:  `Water Level Alert: The water has reached the ${level} level. Please prepare for immediate evacuation.`,
  mdrrmo:    `[SYSTEM] Water level has reached ${level} threshold. Alert has been triggered automatically.`,
});

export const evaluateAndDispatch = async (reading, client) => {
  const db    = client || { query: (...a) => query(...a) };
  const level = reading.flood_level;

  if (level === 'NORMAL') {
    await db.query(
      `UPDATE flood_alerts
       SET is_active = FALSE, resolved_at = NOW(), siren_active = FALSE
       WHERE camera_id = $1 AND is_active = TRUE`,
      [reading.camera_id]
    );
    return null;
  }

  const { rows: existing } = await db.query(
    `SELECT id, flood_level FROM flood_alerts
     WHERE camera_id = $1 AND is_active = TRUE LIMIT 1`,
    [reading.camera_id]
  );

  if (existing.length && existing[0].flood_level === level) return null;

  if (existing.length) {
    await db.query(
      `UPDATE flood_alerts
       SET is_active = FALSE, resolved_at = NOW(), siren_active = FALSE
       WHERE id = $1`,
      [existing[0].id]
    );
  }

  const sirenActive = SIREN_LEVELS.has(level);

  const { rows: [alert] } = await db.query(
    `INSERT INTO flood_alerts (camera_id, reading_id, flood_level, trigger_type, siren_active)
     VALUES ($1, $2, $3, 'THRESHOLD_BREACH', $4)
     RETURNING id`,
    [reading.camera_id, reading.id, level, sirenActive]
  );

  const roles    = ESCALATION_MAP[level] || [];
  const messages = buildMessages(level);

  const { rows: recipients } = await db.query(
    `SELECT id, role, fcm_token, phone_number
     FROM users
     WHERE role = ANY($1::user_role[]) AND is_active = TRUE`,
    [roles]
  );

  const dispatches = [];

  for (const user of recipients) {
    const msg = ['RESCUE'].includes(user.role)
      ? messages.responder
      : user.role === 'CITIZEN'
      ? messages.resident
      : messages.mdrrmo;

    if (user.fcm_token) {
      dispatches.push([alert.id, 'FCM', user.role, user.fcm_token, msg, 'SENT']);
    }

    if (SMS_LEVELS.has(level) && user.phone_number) {
      dispatches.push([alert.id, 'SMS', user.role, user.phone_number, msg, 'SENT']);
    }
  }

  if (dispatches.length) {
    const vals = dispatches.map((_, i) => {
      const b = i * 6;
      return `($${b+1},$${b+2},$${b+3},$${b+4},$${b+5},$${b+6})`;
    }).join(',');

    await db.query(
      `INSERT INTO alert_dispatches
         (alert_id, channel, recipient_role, recipient_ref, message_sent, status)
       VALUES ${vals}`,
      dispatches.flat()
    );
  }

  await writeAuditLog({
    action:     'ALERT_DISPATCHED',
    entityType: 'flood_alerts',
    entityId:   alert.id,
    after: {
      level,
      siren_active: sirenActive,
      recipients:   recipients.length,
    },
  });

  return { alert_id: alert.id, level, siren_active: sirenActive };
};

export const getActive = async () => {
  const { rows } = await query(
    `SELECT a.*, c.location_name, c.lat, c.lng,
            b.name AS barangay_name, b.risk_level
     FROM flood_alerts a
     JOIN cameras c ON c.id = a.camera_id
     LEFT JOIN barangays b ON b.id = c.barangay_id
     WHERE a.is_active = TRUE
     ORDER BY a.triggered_at DESC`
  );
  return rows;
};

export const getHistory = async (params) => {
  const page   = Math.max(1, parseInt(params.page  || '1',  10));
  const limit  = Math.min(100, parseInt(params.limit || '20', 10));
  const offset = (page - 1) * limit;

  const { rows } = await query(
    `SELECT a.*, c.location_name, b.name AS barangay_name
     FROM flood_alerts a
     JOIN cameras c ON c.id = a.camera_id
     LEFT JOIN barangays b ON b.id = c.barangay_id
     ORDER BY a.triggered_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return rows;
};

export const resolveAlert = async (alertId, userId, notes) => {
  const { rows } = await query(
    `UPDATE flood_alerts
     SET is_active = FALSE, resolved_at = NOW(),
         resolved_by = $2, siren_active = FALSE, notes = $3
     WHERE id = $1 AND is_active = TRUE
     RETURNING *`,
    [alertId, userId, notes || null]
  );
  return rows[0] || null;
};