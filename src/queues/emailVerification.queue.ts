import { Queue } from 'bullmq';
import { redisConnection } from './redisConnection';

export interface EmailVerificationJobData {
  userId: string;
  email: string;
  reason: 'registration' | 'resend';
  correlationId?: string;
}

export const EmailVerificationQueue = new Queue<EmailVerificationJobData>('email-verification', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 1000 },
  },
});

export async function queueEmailVerification(data: EmailVerificationJobData) {
  return EmailVerificationQueue.add('send-email-verification', {
    ...data,
    queuedAt: Date.now(),
  } as EmailVerificationJobData & { queuedAt: number }, {
    jobId: `email-verification:${data.userId}:${Date.now()}`,
  });
}
