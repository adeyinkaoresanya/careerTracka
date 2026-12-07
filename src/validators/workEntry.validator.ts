import { z } from 'zod';

export const createEntrySchema = z.object({
  body: z.object({
    professionalRoleId: z.cuid2('Invalid professional role ID'),
    title: z.string().trim().max(255).optional(),
    jobContent: z.string().min(1, 'Content is required'),
    tools: z.array(z.string().max(255)).optional(),

    weekStart: z.coerce.date().max(new Date(), {
      message: 'Week start cannot be in the future',
    }),

    weekEnd: z.coerce.date().max(new Date(), {
      message: 'Week end cannot be in the future',
    }),
  }).refine(
    data => data.weekStart <= data.weekEnd,
    {
      message: 'Week start cannot be after week end',
      path: ['weekEnd'],
    }
  ),
});

export const listEntriesSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['pending','processing','ready','failed']).optional(),
    search: z.string().max(200).optional(),
    sortBy: z.enum(['createdAt','updatedAt']).default('createdAt'),
    sortOrder: z.enum(['asc','desc']).default('desc'),

  }),
});

export const entryParamsSchema = z.object({
  params: z.object({
    id: z.cuid2('Invalid work entry ID'),
  }),
});

export const updateEntrySchema = z.object({
  params: z.object({
    id: z.cuid2('Invalid work entry ID'),
  }),
  body: z.object({
    professionalRoleId: z.cuid2('Invalid professional role ID').optional(),
    title: z.string().trim().max(255).optional(),
    jobContent: z.string().trim().min(1, 'Content is required').optional(),
    tools: z.array(z.string().trim().max(255)).optional(),
    weekStart: z.coerce.date().max(new Date(), { message: 'Week start cannot be in the future' }).optional(),
    weekEnd: z.coerce.date().max(new Date(), { message: 'Week end cannot be in the future' }).optional(),
    objective: z.string().trim().max(2000).optional(),
    outcome: z.string().trim().max(2000).optional(),
    supportingEvidence: z.string().trim().max(5000).optional(),
  }).strict().refine(data => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  }).refine(
    data => !data.weekStart || !data.weekEnd || data.weekStart <= data.weekEnd,
    { message: 'Week start cannot be after week end', path: ['weekEnd'] },
  ),
});
