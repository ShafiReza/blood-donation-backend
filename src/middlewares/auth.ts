import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import type { Role } from '../types/index.js';

/**
 * Verifies the Bearer JWT, then reloads the user from MongoDB so that role and status are
 * ALWAYS taken from the database (never from the token or the client).
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw new ApiError(401, 'Authentication required');

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(header.slice(7), env.JWT_SECRET) as jwt.JwtPayload;
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }

  const user = await User.findById(payload.sub).lean();
  if (!user) throw new ApiError(401, 'Account no longer exists');

  req.user = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role: user.role,
    status: user.status,
    bloodGroup: user.bloodGroup,
    district: user.district,
    upazila: user.upazila,
  };
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to perform this action'));
    next();
  };

/** Blocks restricted activities (creating requests, donating, paying) for blocked accounts. */
export const requireActive: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new ApiError(401, 'Authentication required'));
  if (req.user.status === 'blocked') {
    return next(new ApiError(403, 'Your account is blocked. You cannot perform this action.'));
  }
  next();
};
