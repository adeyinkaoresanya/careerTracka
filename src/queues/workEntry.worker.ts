import {
  Worker,
  UnrecoverableError,
  type Job,
} from 'bullmq';

import { Prisma } from '@prisma/client';
import axios from 'axios';
import { redisConnection } from './redisConnection';
import { logger } from '../lib/logger';
import { deadLetterQueue } from './dead-letter.queue';
import { analysisService } from '../services/analysis.service';
import { AppError } from '../lib/errors';

type AnalysisJobData = {
  entryId: string;
  userId: string;
  sessionId: string;
  correlationId: string;
};

const worker = new Worker<AnalysisJobData>(
  'processing-entry',
  async (job: Job<AnalysisJobData>) => {
    const { entryId, userId, sessionId, correlationId } = job.data;

    logger.info(
      { correlationId, entryId, userId, sessionId },
      'Work entry analysis job started'
    );

    try {
      return await analysisService.analyseEntry(
        entryId,
        userId,
        sessionId
      );
    } catch (error) {
      const err = error instanceof Error
        ? error
        : new Error(String(error));

      const maxAttempts = job.opts.attempts ?? 1;

      logger.error(
        {
          correlationId,
          entryId,
          userId,
          sessionId,
          error: err.message,
          attempt: job.attemptsMade + 1,
          maxAttempts,
        },
        'Work entry analysis failed'
      );

      if (isPermanentError(err)) {
        throw new UnrecoverableError(err.message);
      }

      throw err;
    }
  },
  {
    connection: redisConnection,
    concurrency: 3,
  }
);


worker.on('failed', async (job, error) => {
  if (!job) return;

  const isPermanent = error instanceof UnrecoverableError;
  const maxAttempts = job.opts.attempts ?? 1;
  const isFinalAttempt = job.attemptsMade >= maxAttempts;

  // Don't mark the session failed while BullMQ can still retry.
  if (!isPermanent && !isFinalAttempt) return;

  const {
    entryId,
    userId,
    sessionId,
    correlationId,
  } = job.data;

  logger.error(
    {
      jobId: job.id,
      entryId,
      userId,
      sessionId,
      correlationId,
      attempts: job.attemptsMade,
      isPermanent,
      error: error.message,
    },
    'Work entry analysis permanently failed'
  );

  try {
    await analysisService.failAnalysis(
      sessionId,
      entryId,
      userId,
      error.message
    );
  } catch (dbError) {
    logger.error(
      { sessionId, error: dbError },
      'Failed to update analysis session status'
    );
  }

  try {
    await deadLetterQueue.add(
      'failed-work-entry-analysis',
      {
        originalJobId: job.id,
        originalQueue: 'processing-entry',
        data: job.data,
        error: error.message,
        failedAt: new Date().toISOString(),
        attempts: job.attemptsMade,
      },
      {
        jobId: `work-entry-${job.id}`,
      }
    );
  } catch (dlqError) {
    logger.error(
      { jobId: job.id, error: dlqError },
      'Failed to enqueue work entry in DLQ'
    );
  }
});

worker.on('completed', (job) => {
  logger.info(
    { jobId: job.id },
    'Work entry analysis job completed'
  );
});



function isPermanentError(error: unknown): boolean {
  if (error instanceof AppError) return true;

  if (
    error instanceof Prisma.PrismaClientValidationError ||
    error instanceof TypeError ||
    error instanceof ReferenceError ||
    error instanceof SyntaxError
  ) {
    return true;
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status;

    if (
      status &&
      status >= 400 &&
      status < 500 &&
      status !== 408 &&
      status !== 429
    ) {
      return true;
    }
  }

  return false;
}





























































// import { Worker, UnrecoverableError, type Job } from 'bullmq';
// import { redisConnection } from './redisConnection';
// import { logger } from '../lib/logger';
// import { deadLetterQueue } from './dead-letter.queue';
// import { analysisService } from '../services/analysis.service';

// const worker = new Worker(
//   'processing-entry',
//   async (job: Job) => {
//     const { entryId, userId, sessionId, correlationId } = job.data as {
//       entryId: string;
//       userId: string;
//       sessionId: string;
//       correlationId: string;
//     };

//     logger.info(
//       { correlationId, entryId, userId },
//       'Work entry analysis job started'
//     );

//     try {
//       return await analysisService.analyseEntry(entryId, userId, sessionId);
//     } catch (error) {
//       const err = error instanceof Error ? error : new Error(String(error));
//       const maxAttempts = job.opts.attempts ?? 1;
//       const isFinalAttempt = job.attemptsMade >= maxAttempts - 1;

//       logger.error(
//         {
//           correlationId,
//           entryId,
//           userId,
//           error: err.message,
//           attempt: job.attemptsMade + 1,
//           maxAttempts,
//           isFinalAttempt,
//         },
//         'Work entry analysis failed'
//       );

//       throw err;
//     }
//   },
//   {
//     connection: redisConnection,
//     concurrency: 3,
//   }
// );

// worker.on('completed', (job) => {
//   logger.info({ jobId: job.id }, 'Work entry analysis job completed');
// });

// worker.on('failed', async (job, error) => {
//   if (!job) return;

//   const maxAttempts = job.opts.attempts ?? 1;
//   if (job.attemptsMade < maxAttempts) return;

//   logger.error(
//     {
//       jobId: job.id,
//       entryId: job.data.entryId,
//       userId: job.data.userId,
//       correlationId: job.data.correlationId,
//       attempts: job.attemptsMade,
//       error: error.message,
//     },
//     'Work entry analysis exhausted all retries'
//   );

//   try {
//     await deadLetterQueue.add(
//       'failed-work-entry-analysis',
//       {
//         originalJobId: job.id,
//         originalQueue: 'processing-entry',
//         data: job.data,
//         error: error.message,
//         failedAt: new Date().toISOString(),
//         attempts: job.attemptsMade,
//       },
//       {
//         jobId: `work-entry-${job.id}`,
//       }
//     );
//   } catch (dlqError) {
//     logger.error(
//       { jobId: job.id, error: dlqError },
//       'Failed to enqueue work entry in DLQ'
//     );
//   }
// });


