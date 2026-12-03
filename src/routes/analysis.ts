import { Router } from 'express';
import * as analysisController from '../controllers/analysis.controller';
import { authenticate } from '../middleware';
import { validate } from '../middleware/validate';
import { analysisEntryParamsSchema, analysisStatusParamsSchema } from '../validators/analysis.validator';

const router = Router();
router.use(authenticate);

/**
 * @swagger
 * /work/entries/{id}/analyses:
 *   get:
 *     summary: View analysis history for a work entry
 *     tags: [Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Analysis history returned
 *       404:
 *         description: Work entry not found
 *       401:
 *         description: Authentication required
 */
router.get(
  '/entries/:id/analyses',
  validate(analysisEntryParamsSchema),
  analysisController.listAnalyses
);

/**
 * @swagger
 * /work/entries/{id}/analyse:
 *   post:
 *     summary: Analyse a work entry with AI
 *     tags: [Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Entry analysed successfully
 *         content:
 *           application/json:
 *             allOf:
 *               - $ref: '#/components/schemas/ApiSuccess'
 *               - type: object
 *                 properties:
 *                   meta:
 *                     type: object
 *                     properties:
 *                       processing:
 *                         $ref: '#/components/schemas/ProcessingState'
 *                       statusUrl:
 *                         type: string
 *       404:
 *         description: Work entry not found
 *       401:
 *         description: Authentication required
 */
router.post(
  '/entries/:id/analyse',
  validate(analysisEntryParamsSchema),
  analysisController.analyseEntry
);

/**
 * @swagger
 * /work/entries/{entryId}/analyses/{sessionId}:
 *   get:
 *     summary: Get the status of an AI analysis session
 *     tags: [Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: entryId
 *         required: true
 *         schema:
 *           type: string
 *         description: Work entry ID
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *         description: Analysis session ID
 *     responses:
 *       200:
 *         description: Analysis status returned successfully
 *         content:
 *           application/json:
 *             allOf:
 *               - $ref: '#/components/schemas/ApiSuccess'
 *               - type: object
 *                 properties:
 *                   data:
 *                     type: object
 *                     required: [entryId, sessionId, status]
 *                     properties:
 *                       entryId:
 *                         type: string
 *                       sessionId:
 *                         type: string
 *                       status:
 *                         type: string
 *                         enum: [pending, processing, completed, failed]
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 *       404:
 *         description: Analysis session or work entry not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
router.get(
  '/entries/:entryId/analyses/:sessionId',
  validate(analysisStatusParamsSchema),
  analysisController.getAnalysisStatus
);

export default router;