import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface ListWorkEntriesOptions {
	page: number;
	limit: number;
	search?: string;
	sortBy?: 'createdAt' | 'updatedAt';
	sortOrder?: 'asc' | 'desc';
}

export const workEntryRepository = {
	async create(data: {
  userId: string;
  professionalRoleId: string;
  jobContent: string;
  tools: string[];
  weekStart: Date;
  weekEnd: Date;
}) {
  return prisma.workEntry.create({
    data: {
      userId: data.userId,
      professionalRoleId: data.professionalRoleId,
      jobContent: data.jobContent,
      tools: data.tools,
      weekStart: data.weekStart,
      weekEnd: data.weekEnd,
    },
  });
},

	async findById(id: string) {
  return prisma.workEntry.findFirst({
    where: {
      id,
      deletedAt: null,
    },
  });
},


	async listForUser(userId: string, options: ListWorkEntriesOptions) {
		const {
			page,
			limit,
			search,
			sortBy = 'createdAt',
			sortOrder = 'desc',
		} = options;

		const where: Prisma.WorkEntryWhereInput = {
			userId,
			deletedAt: null,
		};

		

		if (search) {
			where.OR = [
				{ jobContent: { contains: search, mode: 'insensitive' } },
				{ professionalRole: { is: { jobTitle: { contains: search, mode: 'insensitive' } } } },
			];
		}

		const [entries, total] = await Promise.all([
			prisma.workEntry.findMany({
				where,
				orderBy: { [sortBy]: sortOrder },
				skip: (page - 1) * limit,
				take: limit,
				include: {
					professionalRole: {
						select: { id: true, jobTitle: true, organisation: true, industry: true },
					},
				},
			}),
			prisma.workEntry.count({ where }),
		]);

		return {
			data: entries,
			meta: { page, limit, total },
		};
	},

	async softDelete(id: string, deletedBy: string) {
		return prisma.workEntry.update({
			where: { id },
			data: {
				deletedAt: new Date(),
				// deletedBy,
			},
		});
	},
};
