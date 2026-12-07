import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface ListAchievementsOptions {
  page: number;
  limit: number;
  status?: 'draft' | 'approved' | 'rejected';
}

export const achievementRepository = {
  async listArchivedForUser(userId: string, page: number, limit: number) {
    const where = { userId, deletedAt: null, archivedAt: { not: null } };
    const [items, total] = await Promise.all([
      prisma.achievement.findMany({
        where,
        orderBy: { archivedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          workEntry: { select: { id: true, professionalRole: { select: { id: true, jobTitle: true } } } },
          analysisSession: { select: { id: true, status: true } },
        },
      }),
      prisma.achievement.count({ where }),
    ]);
    return { items, total };
  },

  async createAchievement(data: {
    userId: string;
    workEntryId: string;
    analysisSessionId: string;
    statement: string;
    skills: string[];
  }) {
    return prisma.achievement.create({
      data,
    });
  },

  async listGroupedForUser(
    userId: string,
    options: ListAchievementsOptions
  ) {
    const { page, limit, status } = options;
    const offset = (page - 1) * limit;

    const statusFilter = status
      ? Prisma.sql`AND a."status" = ${status}`
      : Prisma.empty;

    const [roleRows, countRows] = await Promise.all([
      prisma.$queryRaw<{ jobRole: string }[]>(Prisma.sql`
        SELECT pr."jobTitle" AS "jobRole"
        FROM "WorkEntry" w
        INNER JOIN "ProfessionalRole" pr
          ON pr."id" = w."professionalRoleId"
        INNER JOIN "Achievement" a
          ON a."workEntryId" = w."id"
        WHERE a."userId" = ${userId}
          AND a."deletedAt" IS NULL
          AND a."archivedAt" IS NULL
          AND w."deletedAt" IS NULL
          AND pr."deletedAt" IS NULL
          ${statusFilter}
        GROUP BY pr."jobTitle"
        ORDER BY pr."jobTitle" ASC
        LIMIT ${limit}
        OFFSET ${offset}
      `),

      prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`
        SELECT COUNT(DISTINCT pr."jobTitle") AS total
        FROM "WorkEntry" w
        INNER JOIN "ProfessionalRole" pr
          ON pr."id" = w."professionalRoleId"
        INNER JOIN "Achievement" a
          ON a."workEntryId" = w."id"
        WHERE a."userId" = ${userId}
          AND a."deletedAt" IS NULL
          AND a."archivedAt" IS NULL
          AND w."deletedAt" IS NULL
          AND pr."deletedAt" IS NULL
          ${statusFilter}
      `),
    ]);

    const jobRoles = roleRows.map(row => row.jobRole);
    const total = Number(countRows[0]?.total ?? 0);

    if (jobRoles.length === 0) {
      return { jobRoles, items: [], total };
    }

    const items = await prisma.achievement.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        ...(status && { status }),
        workEntry: {
          is: {
            userId,
            deletedAt: null,
            professionalRole: {
              is: {
                deletedAt: null,
                jobTitle: { in: jobRoles },
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        workEntry: {
          select: {
            id: true,
            professionalRole: {
              select: {
                id: true,
                jobTitle: true,
              },
            },
          },
        },
        analysisSession: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    return { jobRoles, items, total };
  },

  async findByIdForUser(id: string, userId: string) {
    return prisma.achievement.findFirst({
      where: {
        id,
        userId,
        deletedAt: null,
        archivedAt: null,
      },
      include: {
        workEntry: {
          select: {
            id: true,
            professionalRole: {
              select: {
                id: true,
                jobTitle: true,
              },
            },
          },
        },
        analysisSession: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });
  },

  async updateById(
    id: string,
    userId: string,
    data: {
      statement?: string;
      skills?: string[];
    }
  ) {
    const result = await prisma.achievement.updateMany({
      where: {
        id,
        userId,
        deletedAt: null,
        archivedAt: null,
      },
      data,
    });

    if (result.count === 0) return null;

    return prisma.achievement.findFirst({
      where: {
        id,
        userId,
        deletedAt: null,
        archivedAt: null,
      },
    });
  },

  async approveById(id: string, userId: string) {
    const result = await prisma.achievement.updateMany({
      where: {
        id,
        userId,
        deletedAt: null,
        archivedAt: null,
      },
      data: {
        status: 'approved',
      },
    });

    if (result.count === 0) return null;

    return prisma.achievement.findFirst({
      where: {
        id,
        userId,
        deletedAt: null,
        archivedAt: null,
      },
    });
  },

  async archive(id: string, userId: string) {
    return prisma.achievement.updateMany({
      where: {
        id,
        userId,
        deletedAt: null,
        archivedAt: null,
      },
      data: {
        archivedAt: new Date(),
      },
    });
  },

  async restore(id: string, userId: string) {
    return prisma.achievement.updateMany({
      where: {
        id,
        userId,
        deletedAt: null,
        archivedAt: { not: null },
      },
      data: {
        archivedAt: null,
      },
    });
  },

  async softDelete(id: string, userId: string) {
    return prisma.achievement.updateMany({
      where: {
        id,
        userId,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
      },
    });
  },

  
async createVersion(data: {
  achievementId: string;
  userId: string;
  statement: string;
  skills: string[];
  feedback?: string;
}) {
  const maxRetries = 3;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await prisma.$transaction(
          async tx => {
          // Only draft, active achievements can be regenerated.
          const achievement = await tx.achievement.findFirst({
            where: {
              id: data.achievementId,
              userId: data.userId,
              status: 'draft',
              deletedAt: null,
              archivedAt: null,
            },
            select: { id: true },
          });

          if (!achievement) return null;

          // Count all generated versions, not just the latest.
          const versionCount = await tx.achievementVersion.count({
            where: {
              achievementId: data.achievementId,
            },
          });

          if (versionCount >= 3) return null;

          const latest = await tx.achievementVersion.findFirst({
            where: {
              achievementId: data.achievementId,
            },
            orderBy: {
              version: 'desc',
            },
            select: {
              version: true,
            },
          });

          return tx.achievementVersion.create({
            data: {
              achievementId: data.achievementId,
              statement: data.statement,
              skills: data.skills,
              ...(data.feedback !== undefined && { feedback: data.feedback }),
              version: (latest?.version ?? 0) + 1,
            },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        }
      );
    } catch (error) {
      const isSerializationConflict =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034';

      if (!isSerializationConflict || attempt === maxRetries) {
        throw error;
      }
    }
  }

  throw new Error('Could not create achievement version');
},


  async findLatestVersion(achievementId: string) {
    return prisma.achievementVersion.findFirst({
      where: {
        achievementId,
      },
      orderBy: {
        version: 'desc',
      },
    });
  },
  async findAchievementForRegeneration(id: string, userId: string) {
  return prisma.achievement.findFirst({
    where: {
      id,
      userId,
      deletedAt: null,
      archivedAt: null,
    },
    include: {
      workEntry: {
        include: {
          professionalRole: true,
        },
      },
    },
  });
},

async acceptVersion(
  id: string,
  versionId: string,
  userId: string
) {
  return prisma.$transaction(async (tx) => {
    const achievement = await tx.achievement.findFirst({
      where: {
        id,
        userId,
        status: 'draft',
        deletedAt: null,
        archivedAt: null,
      },
    });

    if (!achievement) return null;

    const latestVersion = await tx.achievementVersion.findFirst({
      where: {
        achievementId: id,
      },
      orderBy: {
        version: 'desc',
      },
    });

    if (!latestVersion || latestVersion.id !== versionId) {
      return null;
    }

    const skills = Array.isArray(latestVersion.skills)
      ? latestVersion.skills.filter(
          (skill): skill is string => typeof skill === 'string'
        )
      : [];

    const result = await tx.achievement.updateMany({
      where: {
        id,
        userId,
        status: 'draft',
        deletedAt: null,
        archivedAt: null,
      },
      data: {
        statement: latestVersion.statement,
        skills,
      },
    });

    if (result.count === 0) return null;

    return tx.achievement.findFirst({
      where: {
        id,
        userId,
        deletedAt: null,
        archivedAt: null,
      },
    });
  });
},
};





























// import { Prisma } from '@prisma/client';
// import { prisma } from '../lib/prisma';

// export interface ListAchievementsOptions {
//   page: number;
//   limit: number;
//   status?: 'draft' | 'approved' | 'rejected';
// //   sortBy?: 'createdAt' | 'updatedAt' | 'status' | 'jobRole';
// //   sortOrder?: 'asc' | 'desc';
// }


// export const achievementRepository = {
//   // async listForUser(userId: string, options: ListAchievementsOptions) {
//   //   const {
//   //     page,
//   //     limit,
//   //     status,
//   //     sortBy = 'createdAt',
//   //     sortOrder = 'desc',
//   //   } = options;

//   //   const where: Prisma.AchievementWhereInput = {
//   //     userId,
//   //     deletedAt: null,
//   //   };

//   //   if (status) {
//   //     where.status = status;
//   //   }

//   //   const orderBy: Prisma.AchievementOrderByWithRelationInput =
//   // sortBy === 'jobRole'
//   //   ? { workEntry: { jobRole: sortOrder } }
//   //   : { [sortBy]: sortOrder };

//   //   const [items, total] = await Promise.all([
//   //     prisma.achievement.findMany({
//   //       where,
//   //       orderBy,
//   //       skip: (page - 1) * limit,
//   //       take: limit,
//   //       include: {
//   //         workEntry: {
//   //           select: {
//   //             id: true,
//   //             jobRole: true,
//   //           },
//   //         },
//   //         analysisSession: {
//   //           select: {
//   //             id: true,
//   //             status: true,
//   //             model: true,
//   //           },
//   //         },
//   //       },
//   //     }),
//   //     prisma.achievement.count({ where }),
//   //   ]);

//   //   return {
//   //     data: items,
//   //     meta: { page, limit, total },
//   //   };
//   // },

//   async createAchievement(data: {
//     userId: string;
//     workEntryId: string;
//     analysisSessionId: string;
//     statement: string;
//     skills: string[];
//   }) {
//     return prisma.achievement.create({
//       data,
//     });
//   },

// async listGroupedForUser(userId: string, options: ListAchievementsOptions) {
//   const { page, limit, status } = options;
//   const offset = (page - 1) * limit;

//   // Optional status filter
//   const statusFilter = status
//     ? Prisma.sql`AND a."status" = ${status}`
//     : Prisma.empty;

//   // Get the paginated job roles
//   const [roleRows, countRows] = await Promise.all([
//     prisma.$queryRaw<{ jobRole: string }[]>(Prisma.sql`
//       SELECT pr."jobTitle" AS "jobRole"
//       FROM "WorkEntry" w
//       INNER JOIN "ProfessionalRole" pr
//         ON pr."id" = w."professionalRoleId"
//       INNER JOIN "Achievement" a
//         ON a."workEntryId" = w."id"
//       WHERE a."userId" = ${userId}
//         AND a."deletedAt" IS NULL
//         AND w."deletedAt" IS NULL
//         AND pr."deletedAt" IS NULL
//         ${statusFilter}
//       GROUP BY pr."jobTitle"
//       ORDER BY pr."jobTitle" ASC
//       LIMIT ${limit}
//       OFFSET ${offset}
//     `),

//     prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`
//       SELECT COUNT(DISTINCT pr."jobTitle") AS total
//       FROM "WorkEntry" w
//       INNER JOIN "ProfessionalRole" pr
//         ON pr."id" = w."professionalRoleId"
//       INNER JOIN "Achievement" a
//         ON a."workEntryId" = w."id"
//       WHERE a."userId" = ${userId}
//         AND a."deletedAt" IS NULL
//         AND w."deletedAt" IS NULL
//         AND pr."deletedAt" IS NULL
//         ${statusFilter}
//     `),
//   ]);

//   const jobRoles = roleRows.map(row => row.jobRole);
//   const total = Number(countRows[0]?.total ?? 0);

//   if (jobRoles.length === 0) {
//     return { jobRoles, items: [], total };
//   }

//   // Fetch all achievements belonging to the selected job roles
//   const items = await prisma.achievement.findMany({
//     where: {
//       userId,
//       deletedAt: null,
//       ...(status && { status }),
//       workEntry: {
//         is: {
//           userId,
//           deletedAt: null,
//           professionalRole: {
//             is: {
//               deletedAt: null,
//               jobTitle: { in: jobRoles },
//             },
//           },
//         },
//       },
//     },
//     orderBy: {
//       createdAt: 'desc',
//     },
//     include: {
//       workEntry: {
//         select: {
//           id: true,
//           professionalRole: {
//             select: {
//               id: true,
//               jobTitle: true,
//             },
//           },
//         },
//       },
//       analysisSession: {
//         select: {
//           id: true,
//           status: true,
//           model: true,
//         },
//       },
//     },
//   });

//   return { jobRoles, items, total };
// },

//   async findByIdForUser(id: string, userId: string) {
//     return prisma.achievement.findFirst({
//       where: {
//         id,
//         userId,
//         deletedAt: null,
//       },
//       include: {
//         workEntry: {
//           select: {
//             id: true,
//             professionalRole: {
//               select: {
//                 id: true,
//                 jobTitle: true,
//               },
//             },
//           },
//         },
//         analysisSession: {
//           select: {
//             id: true,
//             status: true,
//             model: true,
//           },
//         },
//       },
//     });
//   },

//   async updateById(id: string, userId: string, data: {
//     statement?: string;
//     status?: 'draft' | 'approved' | 'rejected';
//     skills?: string[];
//   }) {
//     return prisma.achievement.update({
//       where: {
//         id,
//       userId,
//       deletedAt: null,
//       },
//       data: {
//         ...(data.statement !== undefined && { statement: data.statement }),
//         ...(data.status !== undefined && { status: data.status }),
//         ...(data.skills !== undefined && { skills: data.skills }),
//       },
//       include: {
//         workEntry: {
//           select: {
//             id: true,
//             professionalRole: {
//               select: {
//                 id: true,
//                 jobTitle: true,
//               },
//             },
//           },
//         },
//         analysisSession: {
//           select: {
//             id: true,
//             status: true,
//             model: true,
//           },
//         },
//       },
//     });
//   },

//   async softDelete(id: string, userId: string) {
//     const existing = await prisma.achievement.findFirst({
//       where: { id, userId, deletedAt: null },
//     });

//     if (!existing) return null;

//     return prisma.achievement.update({
//       where: { id, userId },
//       data: { deletedAt: new Date() },
//     });
//   },
// };
