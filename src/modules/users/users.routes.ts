import { Router } from 'express';
import { authenticate, requireRole } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import * as c from './users.controller.js';
import { idParams, listUsersQuery, roleBody, searchDonorsQuery, statusBody, updateProfileSchema } from './users.schema.js';

export const usersRouter = Router();
usersRouter.get('/me', authenticate, c.me);
usersRouter.patch('/me', authenticate, validate({ body: updateProfileSchema }), c.updateMe);
usersRouter.get('/', authenticate, requireRole('admin'), validate({ query: listUsersQuery }), c.list);
usersRouter.patch('/:id/status', authenticate, requireRole('admin'), validate({ params: idParams, body: statusBody }), c.changeStatus);
usersRouter.patch('/:id/role', authenticate, requireRole('admin'), validate({ params: idParams, body: roleBody }), c.changeRole);

export const donorsRouter = Router();
donorsRouter.get('/search', validate({ query: searchDonorsQuery }), c.searchDonors);
