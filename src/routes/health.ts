import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { config } from '../config/env';
import { cacheRedis } from '../lib/cache';
import { successResponse, errorResponse } from '../lib/apiResponse';

const router = Router();

/**
 * @swagger
 * /health/live:
 *   get:
 *     summary: Check service liveness
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is running
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         status: { type: string, example: ok }
 *                         timestamp: { type: string, format: date-time }
 *                         uptime: { type: number }
 *                         environment: { type: string }
 */
router.get('/health/live', (req, res) => {
  res.json(successResponse({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: config.NODE_ENV,
  }));
});

/**
 * @swagger
 * /health/ready:
 *   get:
 *     summary: Check service readiness
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service dependencies are healthy
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/ApiSuccess'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         status: { type: string, example: ok }
 *                         timestamp: { type: string, format: date-time }
 *                         checks:
 *                           type: object
 *                           additionalProperties:
 *                             type: object
 *       503:
 *         description: One or more dependencies are unhealthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
router.get('/health/ready', async (req, res) => {
  const checks: Record<string, any> = {};

  // Check database
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = { status: 'ok' };
  } catch {
    checks.database = { status: 'error' };
  }

  // Check Redis
  try {
    await cacheRedis.ping();
    checks.redis = { status: 'ok' };
  } catch {
    checks.redis = { status: 'error' };
  }

  const allHealthy = Object.values(checks)
    .every(c => c.status === 'ok');

  const readiness = {
    status: allHealthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    checks,
  };

  if (!allHealthy) {
    return res.status(503).json(
      errorResponse('SERVICE_UNAVAILABLE', 'One or more dependencies are unhealthy', readiness)
    );
  }

  res.status(200).json(successResponse(readiness));
});

export default router;
