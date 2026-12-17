import mongoose from 'mongoose';
import { ApiError } from './ApiError.js';

export function assertObjectId(id: string, label = 'id'): string {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, `Invalid ${label}`);
  return id;
}
