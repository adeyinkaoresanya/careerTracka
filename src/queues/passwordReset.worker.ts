import crypto from 'crypto';
import { Worker, UnrecoverableError, type Job } from 'bullmq';

import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { config } from '../config/env';
import emailClient from '../config/nodemailer';
import { redisConnection } from './redisConnection';
import { deadLetterQueue } from './dead-letter.queue';
import type { PasswordResetJobData } from './passwordReset.queue';

function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export const passwordResetWorker = new Worker<PasswordResetJobData>(
  'password-reset',
  async (job: Job<PasswordResetJobData>) => {
    const { userId, email, correlationId } = job.data;

    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, email: true, isActive: true },
    });

    if (!user || !user.isActive) return { skipped: true };
    if (user.email !== email) {
      throw new UnrecoverableError('Password reset recipient changed');
    }

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);
    const expiresAt = new Date(
      Date.now() + config.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000,
    );

    await prisma.passwordResetToken.deleteMany({ where: { userId } });
    await prisma.passwordResetToken.create({
      data: { userId, tokenHash, expiresAt },
    });

    if (!config.SMTP_HOST || !config.MAIL_FROM) {
      throw new UnrecoverableError('SMTP configuration is incomplete');
    }

    const resetUrl = `${config.FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}`;

    try {
      await emailClient.sendMail({
        from: config.MAIL_FROM,
        to: user.email,
        subject: 'Reset your CareerTracka password',
        text: `Reset your CareerTracka password: ${resetUrl}`,
        html: `<p>Reset your CareerTracka password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
      });

      logger.info(
        { userId, correlationId, attempt: job.attemptsMade + 1 },
        'Password reset message sent',
      );
      return { sent: true };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      logger.warn(
        { userId, correlationId, error: err.message, attempt: job.attemptsMade + 1 },
        'Password reset delivery failed',
      );
      throw err;
    }
  },
  { connection: redisConnection, concurrency: 3 },
);

passwordResetWorker.on('failed', async (job, error) => {
  if (!job) return;

  const maxAttempts = job.opts.attempts ?? 1;
  const isPermanent = error instanceof UnrecoverableError;
  const isFinalAttempt = job.attemptsMade >= maxAttempts;

  if (!isPermanent && !isFinalAttempt) return;

  await deadLetterQueue.add('password-reset-failed', {
    queue: 'password-reset',
    jobId: job.id,
    data: {
      userId: job.data.userId,
      correlationId: job.data.correlationId,
    },
    error: error.message,
  });

  logger.error(
    { userId: job.data.userId, error: error.message },
    'Password reset job moved to dead letter queue',
  );
});
