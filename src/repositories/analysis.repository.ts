import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';


export const analysisRepository = {
  async findLatestSessionForWorkEntry(workEntryId: string, userId: string) {
    return prisma.analysisSession.findFirst({
      where: { workEntryId, deletedAt: null, workEntry: { userId, deletedAt: null } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true },
    });
  },

  async findWorkEntry(id: string, userId: string) {
    return prisma.workEntry.findFirst({
      where: {
        id,
        userId,
        deletedAt: null,
      },
      include: {
        professionalRole: {
          select: { id: true, jobTitle: true , professionalLevel: true, industry: true },
        },
      },
    });
  },

  async listSessionsForWorkEntry(workEntryId: string, userId: string) {
    return prisma.analysisSession.findMany({
      where: {
        workEntryId,
        workEntry: {
          userId,
          deletedAt: null,
        },
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        workEntryId: true,
        status: true,
        analysisResult: true,
        errorMessage: true,
        createdAt: true,
        completedAt: true,
        achievements: {
          where: { deletedAt: null, archivedAt: null },
          select: { id: true, statement: true },
        },
      },
    });
  },

  async createSession(workEntryId: string) {
    return prisma.analysisSession.create({
      data: {
        workEntryId,
        status: 'queued',
      },
    });
  },


  async findSession(
  sessionId: string,
  workEntryId: string,
  userId: string
) {
  return prisma.analysisSession.findFirst({
    where: {
      id: sessionId,
      workEntryId,
      deletedAt: null,
      workEntry: {
        userId,
        deletedAt: null,
      },
    },
    select: {
      id: true,
      status: true,
    },
  });
},

  async markSessionProcessing(
  sessionId: string,
  workEntryId: string,
  userId: string
) {
  return prisma.analysisSession.updateMany({
    where: {
      id: sessionId,
      workEntryId,
      status: {
        in: ['queued', 'processing'],
      },
      deletedAt: null,
      workEntry: {
        userId,
        deletedAt: null,
      },
    },
    data: {
      status: 'processing',
    },
  });
},   

async completeAnalysis(
  sessionId: string,
  workEntryId: string,
  userId: string,
  analysisResult: object,
  metadata: object,
  achievementData: {
    userId: string;
    workEntryId: string;
    statement: string;
    skills: Prisma.InputJsonValue;
  }
) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.analysisSession.updateMany({
      where: {
        id: sessionId,
        workEntryId,
        status: 'processing',
        deletedAt: null,
        workEntry: {
          userId,
          deletedAt: null,
        },
      },
      data: {
        status: 'completed',
        analysisResult: analysisResult as Prisma.InputJsonValue,
        metadata: metadata as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      throw new Error('Analysis session could not be completed');
    }

    const achievement = await tx.achievement.create({
      data: {
        ...achievementData,
        analysisSessionId: sessionId,
      },
    });

    const session = await tx.analysisSession.findUniqueOrThrow({
      where: { id: sessionId },
    });

    return { session, achievement };
  });
},

async failSession(
  sessionId: string,
  workEntryId: string,
  userId: string,
  error: string
) {
  return prisma.analysisSession.updateMany({
    where: {
      id: sessionId,
      workEntryId,
      status: {
        in: ['queued', 'processing'],
      },
      deletedAt: null,
      workEntry: {
        userId,
        deletedAt: null,
      },
    },
    data: {
      status: 'failed',
      errorMessage: error,
    },
  });
},
}
