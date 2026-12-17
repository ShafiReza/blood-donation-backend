import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import * as service from './users.service.js';

export const me = async (req: Request, res: Response) => {
  sendSuccess(res, await service.getMe(req.user!.id));
};

export const updateMe = async (req: Request, res: Response) => {
  sendSuccess(res, await service.updateMe(req.user!.id, req.body), 'Profile updated');
};

export const list = async (_req: Request, res: Response) => {
  const { items, meta } = await service.listUsers(res.locals.query);
  sendSuccess(res, items, 'Users fetched', 200, meta);
};

export const changeStatus = async (req: Request, res: Response) => {
  const user = await service.setUserStatus(req.user!.id, res.locals.params.id, req.body.status);
  sendSuccess(res, user, user.status === 'blocked' ? 'User blocked' : 'User unblocked');
};

export const changeRole = async (req: Request, res: Response) => {
  const user = await service.setUserRole(req.user!.id, res.locals.params.id, req.body.role);
  sendSuccess(res, user, `User is now ${user.role}`);
};

export const searchDonors = async (_req: Request, res: Response) => {
  const { items, meta } = await service.searchDonors(res.locals.query);
  sendSuccess(res, items, 'Donors fetched', 200, meta);
};
