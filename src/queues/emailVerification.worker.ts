import crypto from 'crypto';
import { Worker, UnrecoverableError, type Job } from 'bullmq';

import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { config } from '../config/env';
import emailClient from '../config/nodemailer';
import { redisConnection } from './redisConnection';
import { deadLetterQueue } from './dead-letter.queue';
import type { EmailVerificationJobData } from './emailVerification.queue';

function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export const emailVerificationWorker = new Worker<EmailVerificationJobData>(
  'email-verification',
  async (job: Job<EmailVerificationJobData>) => {
    const { userId, email, reason, correlationId } = job.data;

    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, email: true, emailVerifiedAt: true, isActive: true },
    });

    if (!user || !user.isActive || user.emailVerifiedAt) {
      return { skipped: true };
    }

    if (user.email !== email) {
      throw new UnrecoverableError('Email verification recipient changed');
    }

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);
    const expiresAt = new Date(
      Date.now() + config.EMAIL_VERIFICATION_TOKEN_TTL_MINUTES * 60 * 1000,
    );

    await prisma.emailVerificationToken.deleteMany({ where: { userId } });
    await prisma.emailVerificationToken.create({
      data: { userId, tokenHash, expiresAt },
    });

    if (!config.SMTP_HOST || !config.MAIL_FROM) {
      throw new UnrecoverableError('SMTP configuration is incomplete');
    }

    const verificationUrl = `${config.FRONTEND_URL}/verify-email?token=${encodeURIComponent(token)}`;

    try {
      await emailClient.sendMail({
        from: config.MAIL_FROM,
        to: user.email,
        subject: 'Verify your CareerTracka email address',
        text: `Verify your CareerTracka email address: ${verificationUrl}`,
        html: `<p>Verify your CareerTracka email address:</p><p><a href="${verificationUrl}">${verificationUrl}</a></p>`,
      });

      logger.info(
        { userId, reason, correlationId, attempt: job.attemptsMade + 1 },
        'Email verification message sent',
      );

      return { sent: true };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      logger.warn(
        { userId, reason, correlationId, error: err.message, attempt: job.attemptsMade + 1 },
        'Email verification delivery failed',
      );
      throw err;
    }
  },
  { connection: redisConnection, concurrency: 3 },
);

emailVerificationWorker.on('failed', async (job, error) => {
  if (!job) return;

  const maxAttempts = job.opts.attempts ?? 1;
  const isPermanent = error instanceof UnrecoverableError;
  const isFinalAttempt = job.attemptsMade >= maxAttempts;

  if (!isPermanent && !isFinalAttempt) return;

  await deadLetterQueue.add('email-verification-failed', {
    queue: 'email-verification',
    jobId: job.id,
    data: {
      userId: job.data.userId,
      reason: job.data.reason,
      correlationId: job.data.correlationId,
    },
    error: error.message,
  });

  logger.error(
    { userId: job.data.userId, reason: job.data.reason, error: error.message },
    'Email verification job moved to dead letter queue',
  );
});
