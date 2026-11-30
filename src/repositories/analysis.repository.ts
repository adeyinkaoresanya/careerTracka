import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';


export const analysisRepository = {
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
        model: true,
        errorMessage: true,
        createdAt: true,
        completedAt: true,
      },
    });
  },

  async createSession(workEntryId: string) {
    return prisma.analysisSession.create({
      data: {
        workEntryId,
        status: 'processing',
      },
    });
  },

  async completeSession(
    sessionId: string,
    workEntryId: string,
    userId: string,
    analysisResult: object,
    model: string
  ) {
    const owned = await prisma.analysisSession.findFirst({
      where: {
        id: sessionId,
        workEntryId,
        workEntry: { userId, deletedAt: null },
        deletedAt: null,
      },
    });

    if (!owned) return null;

    return prisma.analysisSession.updateMany({
      where: {
    id: sessionId,
    workEntryId,
    workEntry: {
      userId,
      deletedAt: null,
    },
    deletedAt: null,
  },
      data: {
        status: 'completed',
        analysisResult,
        model,
        completedAt: new Date(),
      },
    });
  },

  async failSession(
    sessionId: string,
    workEntryId: string,
    userId: string,
    error: string
  ) {
    const owned = await prisma.analysisSession.findFirst({
      where: {
        id: sessionId,
        workEntryId,
        workEntry: { userId, deletedAt: null },
        deletedAt: null,
      },
    });

    if (!owned) return null;

    return prisma.analysisSession.updateMany({
      where: {
        id: sessionId,
        workEntryId,
        workEntry: {
          userId,
          deletedAt: null,
        },
        deletedAt: null,
      },
      data: {
        status: 'failed',
        errorMessage: error,
      },
    });
  },
};