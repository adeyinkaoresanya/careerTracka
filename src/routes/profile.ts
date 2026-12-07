import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware';
import { validate } from '../middleware/validate';
import { config } from '../config/env';
import { updateProfileSchema, changePasswordSchema } from '../validators/profile.validator';
import * as profileController from '../controllers/profile.controller';
import { BadRequestError } from '../lib/errors';

const router = Router();
router.use(authenticate);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.AVATAR_MAX_BYTES },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      callback(new BadRequestError('Only JPEG, PNG, and WebP images are allowed'));
      return;
    }
    callback(null, true);
  },
});

/**
 * @swagger
 * /users/me:
 *   get:
 *     summary: Get the authenticated user's profile
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile returned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiSuccess'
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 *   patch:
 *     summary: Update the authenticated user's profile
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName: { type: string }
 *               lastName: { type: string }
 *     responses:
 *       200:
 *         description: Profile updated
 *       401:
 *         description: Authentication required
 */
router.get('/me', profileController.getProfile);
router.patch('/me', validate(updateProfileSchema), profileController.updateProfile);
router.patch('/me/password', validate(changePasswordSchema), profileController.changePassword);
router.post('/me/avatar', upload.single('avatar'), profileController.uploadAvatar);
router.delete('/me/avatar', profileController.removeAvatar);

export default router;
