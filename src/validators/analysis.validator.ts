import { z } from 'zod';

export const analysisEntryParamsSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Work entry id is required'),
  }),
});


export const analysisStatusParamsSchema = z.object({
  params: z.object({
    entryId: z.string().min(1, 'Entry id is required'),
    sessionId: z.string().min(1, 'Session id is required'),
  }),
});