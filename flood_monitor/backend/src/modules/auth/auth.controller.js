import * as authService from './auth.service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { writeAuditLog } from '../../middleware/audit.js';

export const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  await writeAuditLog({ userId: result.user.id, action: 'USER_REGISTER', entityType: 'users', entityId: result.user.id, ip: req.ip });
  res.status(201).json({ success: true, data: result });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  await writeAuditLog({ userId: result.user.id, action: 'USER_LOGIN', entityType: 'users', entityId: result.user.id, ip: req.ip });
  res.json({ success: true, data: result });
});

export const refresh = asyncHandler(async (req, res) => {
  const tokens = await authService.refresh(req.body.refresh_token);
  res.json({ success: true, data: tokens });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});

export const updateFcmToken = asyncHandler(async (req, res) => {
  await authService.updateFcmToken(req.user.id, req.body.fcm_token);
  res.json({ success: true, message: 'FCM token updated' });
});