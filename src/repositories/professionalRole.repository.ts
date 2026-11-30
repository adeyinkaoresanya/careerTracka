import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface ListProfessionalRolesOptions {
  page: number;
  limit: number;
  isActive?: boolean;
  search?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'jobTitle';
  sortOrder?: 'asc' | 'desc';
}

export interface ProfessionalRoleUpdate {
  jobTitle?: string;
  professionalLevel?: string | null;
  industry?: string | null;
  employmentType?: string | null;
  organisation?: string | null;
  description?: string | null;
  responsibilities?: string[];
}

export const professionalRoleRepository = {
  async create(
    userId: string,
    data: {
      jobTitle: string;
      professionalLevel?: string | null;
      industry?: string | null;
      employmentType?: string | null;
      organisation?: string | null;
      description?: string | null;
      responsibilities?: string[];
      isActive?: boolean;
    }
  ) {
    return prisma.professionalRole.create({
      data: {
        userId,
        ...data,
      },
    });
  },

  async findByIdForUser(id: string, userId: string) {
    return prisma.professionalRole.findFirst({
      where: { id, userId, deletedAt: null },
    });
  },

  async listForUser(userId: string, options: ListProfessionalRolesOptions) {
    const {
      page,
      limit,
      isActive,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = options;

    const where: Prisma.ProfessionalRoleWhereInput = { userId, deletedAt: null };

    if (isActive !== undefined) where.isActive = isActive;
    if (search) {
      where.OR = [
        { jobTitle: { contains: search, mode: 'insensitive' } },
        { organisation: { contains: search, mode: 'insensitive' } },
        { industry: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.professionalRole.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.professionalRole.count({ where }),
    ]);

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  async updateById(
  id: string,
  userId: string,
  data: ProfessionalRoleUpdate
) {
  return prisma.professionalRole.update({
    where: { id, userId},
    data,
  });
},

  async updateStatus(id: string, userId: string, isActive: boolean) {
  return prisma.professionalRole.update({
    where: {
      id,
      userId,
    },
    data: {
      isActive,
    },
  });
},

async softDelete(id: string, userId: string) {
  return prisma.professionalRole.update({
    where: {
      id,
      userId,
    },
    data: {
      deletedAt: new Date(),
    },
  });
},

};
