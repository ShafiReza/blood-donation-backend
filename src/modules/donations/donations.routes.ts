import { Router } from 'express';
import { authenticate, requireActive, requireRole } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import * as c from './donations.controller.js';
import { createDonationSchema, idParams, listQuery, publicQuery, statusBody, updateDonationSchema } from './donations.schema.js';

const router = Router();

router.get('/public', validate({ query: publicQuery }), c.listPublic);
router.get('/my', authenticate, validate({ query: listQuery }), c.listMine);
router.get('/', authenticate, requireRole('admin', 'volunteer'), validate({ query: listQuery }), c.listAll);
router.post('/', authenticate, requireActive, validate({ body: createDonationSchema }), c.create);

router.get('/:id', authenticate, validate({ params: idParams }), c.getOne);
router.patch('/:id', authenticate, validate({ params: idParams, body: updateDonationSchema }), c.update);
router.delete('/:id', authenticate, validate({ params: idParams }), c.remove);
router.patch('/:id/status', authenticate, validate({ params: idParams, body: statusBody }), c.changeStatus);
router.post('/:id/respond', authenticate, requireActive, validate({ params: idParams }), c.respond);

export default router;
