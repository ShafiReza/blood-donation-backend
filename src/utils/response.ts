import type { Response } from 'express';

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function sendSuccess<T>(res: Response, data: T, message = 'OK', status = 200, meta?: PageMeta): void {
  res.status(status).json({ success: true, message, data, ...(meta ? { meta } : {}) });
}
