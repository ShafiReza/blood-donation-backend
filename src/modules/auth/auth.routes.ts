import { Router } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { fromNodeHeaders } from 'better-auth/node';
import { getAuth } from '../../config/auth.js';
import { env } from '../../config/env.js';
import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import { toUserDTO } from '../users/users.service.js';

const router = Router();

/**
 * Exchanges a valid Better Auth session (cookie) for a signed JWT used on API calls.
 * The role inside the token is informational only - authorization re-reads it from MongoDB.
 */
router.post('/token', async (req, res) => {
  const session = await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session?.user) throw new ApiError(401, 'No active session. Please log in.');

  const user = await User.findById(session.user.id).lean();
  if (!user) throw new ApiError(401, 'Account no longer exists');

  const token = jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: String(user._id),
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
  sendSuccess(res, { token, user: toUserDTO(user) }, 'Token issued');
});

export default router;
