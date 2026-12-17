import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import * as service from './donations.service.js';

export const create = async (req: Request, res: Response) => {
  sendSuccess(res, await service.createRequest(req.user!, req.body), 'Donation request created', 201);
};
export const listPublic = async (_req: Request, res: Response) => {
  const { items, meta } = await service.listPublic(res.locals.query);
  sendSuccess(res, items, 'Requests fetched', 200, meta);
};
export const listMine = async (req: Request, res: Response) => {
  const { items, meta } = await service.listMine(req.user!.id, res.locals.query);
  sendSuccess(res, items, 'Requests fetched', 200, meta);
};
export const listAll = async (_req: Request, res: Response) => {
  const { items, meta } = await service.listAll(res.locals.query);
  sendSuccess(res, items, 'Requests fetched', 200, meta);
};
export const getOne = async (_req: Request, res: Response) => {
  sendSuccess(res, await service.getById(res.locals.params.id));
};
export const update = async (req: Request, res: Response) => {
  sendSuccess(res, await service.updateRequest(req.user!, res.locals.params.id, req.body), 'Donation request updated');
};
export const remove = async (req: Request, res: Response) => {
  await service.deleteRequest(req.user!, res.locals.params.id);
  sendSuccess(res, null, 'Donation request deleted');
};
export const changeStatus = async (req: Request, res: Response) => {
  sendSuccess(res, await service.changeStatus(req.user!, res.locals.params.id, req.body.status), 'Status updated');
};
export const respond = async (req: Request, res: Response) => {
  sendSuccess(res, await service.respond(req.user!, res.locals.params.id), 'Thank you! The requester has been notified of your response.');
};
