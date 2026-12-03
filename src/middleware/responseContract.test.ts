import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validate } from './validate';
import { authenticate } from './authenticate';
import { errorHandler } from './errorHandler';

function testApp() {
  const app = express();
  app.use(express.json());

  app.get('/missing-token', authenticate, (_req, res) => {
    res.json({ success: true, data: {} });
  });

  app.post(
    '/validate',
    validate(z.object({ body: z.object({ email: z.string().email() }), query: z.object({}), params: z.object({}) })),
    (_req, res) => res.json({ success: true, data: {} })
  );

  app.get('/not-found', (_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Resource not found' },
    });
  });

  app.use(errorHandler);
  return app;
}

describe('response contract middleware', () => {
  it('returns a standard authentication error', async () => {
    const res = await request(testApp()).get('/missing-token');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'No token provided' },
    });
  });

  it('returns validation details in a standard error envelope', async () => {
    const res = await request(testApp()).post('/validate').send({ email: 'bad' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeInstanceOf(Array);
  });

  it('never exposes internal details for generic 500s', async () => {
    const app = express();
    app.get('/boom', () => { throw new Error('database password=secret'); });
    app.use(errorHandler);

    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' },
    });
  });

  it('uses the standard not-found shape', async () => {
    const res = await request(testApp()).get('/not-found');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
