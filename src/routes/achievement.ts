
import { Router } from 'express';
import * as achievementController from '../controllers/achievement.controller';
import { authenticate } from '../middleware';
import { validate } from '../middleware/validate';
import {
 achievementIdSchema,
  achievementListSchema,
  achievementUpdateSchema,
  achievementRegenerateSchema,
  achievementVersionParamsSchema,
} from '../validators/achievement.validator';

const router = Router();

router.use(authenticate);

// List achievements
/**
 * @swagger
 * /achievements/archived:
 *   get:
 *     summary: List the authenticated user's archived achievements
 *     tags: [Achievements]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
 *     responses:
 *       200:
 *         description: Archived achievements returned
 */
router.get(
  '/archived',
  validate(achievementListSchema),
  achievementController.listArchivedAchievements
);

router.get(
  '/',
  validate(achievementListSchema),
  achievementController.listAchievements
);

// Get one achievement
router.get(
  '/:id',
  validate(achievementIdSchema),
  achievementController.getAchievement
);

// Edit achievement
router.patch(
  '/:id',
  validate(achievementIdSchema),
  validate(achievementUpdateSchema),
  achievementController.updateAchievement
);

// Approve achievement
router.patch(
  '/:id/approve',
  validate(achievementIdSchema),
  achievementController.approveAchievement
);

// Archive achievement
router.post(
  '/:id/archive',
  validate(achievementIdSchema),
  achievementController.archiveAchievement
);

// Restore archived achievement
router.post(
  '/:id/restore',
  validate(achievementIdSchema),
  achievementController.restoreAchievement
);

// Delete achievement
router.delete(
  '/:id',
  validate(achievementIdSchema),
  achievementController.deleteAchievement
);


router.post(
  '/:id/regenerate',
  validate(achievementIdSchema),
  validate(achievementRegenerateSchema),
  achievementController.regenerateAchievement
);

router.post(
  '/:id/versions/:versionId/accept',
  validate(achievementVersionParamsSchema),
  achievementController.acceptAchievementVersion
);


export default router;




// import { Router } from 'express';
// import * as achievementController from '../controllers/achievement.controller';
// import { authenticate } from '../middleware';
// import { validate } from '../middleware/validate';
// import {
//   achievementIdSchema,
//   achievementListSchema,
//   achievementUpdateSchema,
// } from '../validators/achievement.validator';

// const router = Router();
// router.use(authenticate);

// /**
//  * @swagger
//  * /achievements:
//  *   get:
//  *     summary: Get the user portfolio of achievements
//  *     tags: [Achievements]
//  *     security:
//  *       - bearerAuth: []
//  *     parameters:
//  *       - in: query
//  *         name: page
//  *         schema:
//  *           type: integer
//  *           default: 1
//  *       - in: query
//  *         name: limit
//  *         schema:
//  *           type: integer
//  *           default: 20
//  *       - in: query
//  *         name: status
//  *         schema:
//  *           type: string
//  *           enum: [draft, approved, rejected]
//  *       - in: query
//  *         name: sortBy
//  *         schema:
//  *           type: string
//  *           enum: [createdAt, updatedAt, status, jobRole]
//  *       - in: query
//  *         name: sortOrder
//  *         schema:
//  *           type: string
//  *           enum: [asc, desc]
//  *     responses:
//  *       200:
//  *         description: Achievement list returned
//  *         content:
//  *           application/json:
//  *             allOf:
//  *               - $ref: '#/components/schemas/ApiSuccess'
//  *               - type: object
//  *                 properties:
//  *                   data:
//  *                     type: array
//  *                     items:
//  *                       type: object
//  *                   meta:
//  *                     $ref: '#/components/schemas/ApiPaginationMeta'
//  *       401:
//  *         description: Authentication required
//  */
// router.get('/', validate(achievementListSchema), achievementController.listAchievements);

// /**
//  * @swagger
//  * /achievements/{id}:
//  *   get:
//  *     summary: Get one achievement
//  *     tags: [Achievements]
//  *     security:
//  *       - bearerAuth: []
//  *     parameters:
//  *       - in: path
//  *         name: id
//  *         required: true
//  *         schema:
//  *           type: string
//  *     responses:
//  *       200:
//  *         description: Achievement returned
//  *       404:
//  *         description: Achievement not found
//  *       401:
//  *         description: Authentication required
//  */
// router.get('/:id', validate(achievementIdSchema), achievementController.getAchievement);

// /**
//  * @swagger
//  * /achievements/{id}:
//  *   patch:
//  *     summary: Edit or approve an achievement
//  *     tags: [Achievements]
//  *     security:
//  *       - bearerAuth: []
//  *     parameters:
//  *       - in: path
//  *         name: id
//  *         required: true
//  *         schema:
//  *           type: string
//  *     requestBody:
//  *       required: true
//  *       content:
//  *         application/json:
//  *           schema:
//  *             type: object
//  *             properties:
//  *               statement:
//  *                 type: string
//  *               status:
//  *                 type: string
//  *                 enum: [draft, approved, rejected]
//  *               skills:
//  *                 type: array
//  *                 items:
//  *                   type: string
//  *     responses:
//  *       200:
//  *         description: Achievement updated
//  *       400:
//  *         description: Validation error
//  *       404:
//  *         description: Achievement not found
//  *       401:
//  *         description: Authentication required
//  */
// router.patch('/:id', validate(achievementIdSchema), validate(achievementUpdateSchema), achievementController.updateAchievement);

// /**
//  * @swagger
//  * /achievements/{id}:
//  *   delete:
//  *     summary: Archive an achievement
//  *     tags: [Achievements]
//  *     security:
//  *       - bearerAuth: []
//  *     parameters:
//  *       - in: path
//  *         name: id
//  *         required: true
//  *         schema:
//  *           type: string
//  *     responses:
//  *       200:
//  *         description: Achievement archived successfully
//  *       404:
//  *         description: Achievement not found
//  *       401:
//  *         description: Authentication required
//  */
// router.delete('/:id', validate(achievementIdSchema), achievementController.archiveAchievement);

// export default router;
