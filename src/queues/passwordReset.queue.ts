import { Queue } from 'bullmq';
import { redisConnection } from './redisConnection';

export interface PasswordResetJobData {
  userId: string;
  email: string;
  correlationId?: string;
}

export const PasswordResetQueue = new Queue<PasswordResetJobData>('password-reset', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 1000 },
  },
});

export async function queuePasswordReset(data: PasswordResetJobData) {
  return PasswordResetQueue.add('send-password-reset', {
    ...data,
    queuedAt: Date.now(),
  } as PasswordResetJobData & { queuedAt: number }, {
    jobId: `password-reset:${data.userId}:${Date.now()}`,
  });
}
