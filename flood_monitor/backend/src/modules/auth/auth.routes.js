import { Router } from 'express';
import * as controller from './auth.controller.js';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/auth.js';
import { registerSchema, loginSchema, refreshSchema } from './auth.schema.js';
import Joi from 'joi';

const router = Router();

router.post('/register', validate(registerSchema), controller.register);
router.post('/login',    validate(loginSchema),    controller.login);
router.post('/refresh',  validate(refreshSchema),  controller.refresh);
router.get('/me',        authenticate,             controller.me);
router.patch('/fcm-token',
  authenticate,
  validate(Joi.object({ fcm_token: Joi.string().required() })),
  controller.updateFcmToken
);

export default router;