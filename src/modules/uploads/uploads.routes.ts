import { Router } from 'express';
import multer from 'multer';
import { env } from '../../config/env.js';
import { uploadLimiter } from '../../middlewares/rateLimit.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';

const router = Router();
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) return cb(new ApiError(400, 'Only JPEG, PNG, WebP or GIF images are allowed'));
    cb(null, true);
  },
});

/** Verifies the real file signature, not just the client-supplied mimetype. */
export function detectImageType(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return 'image/gif';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

router.post('/avatar', uploadLimiter, upload.single('image'), async (req, res) => {
  if (!env.IMGBB_API_KEY) throw new ApiError(503, 'Image uploads are not configured. The administrator must set IMGBB_API_KEY.');
  const file = req.file;
  if (!file) throw new ApiError(400, 'Attach an image in the "image" field');
  if (!detectImageType(file.buffer)) throw new ApiError(400, 'The uploaded file is not a valid image');

  const form = new URLSearchParams();
  form.set('image', file.buffer.toString('base64'));

  let json: { success?: boolean; data?: { url?: string; display_url?: string }; error?: { message?: string } };
  try {
    const r = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(env.IMGBB_API_KEY)}`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    json = (await r.json()) as typeof json;
  } catch {
    throw new ApiError(502, 'Could not reach the image host. Please try again.');
  }

  const url = json.data?.display_url ?? json.data?.url;
  if (!json.success || !url) throw new ApiError(502, `Image upload failed${json.error?.message ? `: ${json.error.message}` : ''}`);
  sendSuccess(res, { url }, 'Image uploaded', 201);
});

export default router;
