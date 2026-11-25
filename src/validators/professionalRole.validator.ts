import { z } from 'zod';

const roleBodyFields = {
  jobTitle: z.string().trim().min(1, 'Job title is required').max(255),
  professionalLevel: z.string().trim().max(255).optional(),
  industry: z.string().trim().max(255).optional(),
  employmentType: z.string().trim().max(255).optional(),
  organisation: z.string().trim().max(255).optional(),
  description: z.string().trim().max(5000).optional(),
  responsibilities: z.array(z.string().trim().min(1).max(500)).max(100).optional(),
  isActive: z.boolean().optional(),
};

export const createProfessionalRoleSchema = z.object({
  body: z.object(roleBodyFields).strict(),
});

export const listProfessionalRolesSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    isActive: z.enum(['true', 'false']).transform(value => value === 'true').optional(),
    search: z.string().trim().max(200).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'jobTitle']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const professionalRoleParamsSchema = z.object({
  params: z.object({
    id: z.cuid2('Invalid professional role ID'),
  }),
});

export const updateProfessionalRoleSchema = z.object({
  body: z.object({
    jobTitle: z.string().trim().min(1).max(255).optional(),
    professionalLevel: z.string().trim().max(255).nullable().optional(),
    industry: z.string().trim().max(255).nullable().optional(),
    employmentType: z.string().trim().max(255).nullable().optional(),
    organisation: z.string().trim().max(255).nullable().optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    responsibilities: z.array(z.string().trim().min(1).max(500)).max(100).optional(),
  }).strict().refine(data => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  }),
});

export const updateProfessionalRoleStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean(),
  }).strict(),
});
