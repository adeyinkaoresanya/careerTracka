import { aiService } from '../lib/ai';
import { appEvents } from '../lib/events';
import { AppError, ConflictError, NotFoundError } from '../lib/errors';
import { queueEntryForProcessing } from '../queues/workEntry.queue';
import { ANALYSIS_EVENTS } from '../events/analysis.events';
import { analysisRepository } from '../repositories/analysis.repository';
import { achievementRepository } from '../repositories/achievement.repository';

export const analysisService = {
  async requestAnalysis(
  entryId: string,
  userId: string,
  correlationId: string
) {
  const entry = await analysisRepository.findWorkEntry(entryId, userId);

  if (!entry) throw new NotFoundError('Work entry not found');

  const latestSession = await analysisRepository.findLatestSessionForWorkEntry(entry.id, userId);
  if (latestSession && ['queued', 'pending', 'processing', 'completed'].includes(latestSession.status)) {
    throw new ConflictError('This work entry has already been analysed. Use achievement regeneration to improve its statement.');
  }

  const session = await analysisRepository.createSession(entry.id);

  try {
    await queueEntryForProcessing(
      entry.id,
      userId,
      session.id,
      correlationId
    );
  } catch (error) {
    await analysisRepository.failSession(
      session.id,
      entry.id,
      userId,
      error instanceof Error ? error.message : 'Queue submission failed'
    );
    throw error;
  }

  return {
    workEntryId: entry.id,
    analysisSessionId: session.id,
    status: 'queued',
  };
},  


 async analyseEntry(
    entryId: string,
    userId: string,
    sessionId: string
  ) {
    const entry = await analysisRepository.findWorkEntry(
      entryId,
      userId
    );

    if (!entry) {
      throw new AppError(
        'Work entry not found',
        404,
        'WORK_ENTRY_NOT_FOUND'
      );
    }

    const existingSession = await analysisRepository.findSession(
      sessionId,
      entry.id,
      userId
    );

    if (!existingSession) {
      throw new AppError(
        'Analysis session not found',
        404,
        'ANALYSIS_SESSION_NOT_FOUND'
      );
    }

    if (existingSession.status === 'completed') {
      return { alreadyCompleted: true };
    }

    if (existingSession.status === 'failed') {
      throw new AppError(
        'Analysis session has already failed',
        409,
        'ANALYSIS_ALREADY_FAILED'
      );
    }

    const processing = await analysisRepository.markSessionProcessing(
      sessionId,
      entry.id,
      userId
    );

    if (processing.count === 0) {
      throw new AppError(
        'Analysis session is unavailable',
        409,
        'ANALYSIS_SESSION_UNAVAILABLE'
      );
    }

    const analysis = await aiService.analyzeWorkEntry({
      jobRole: entry.professionalRole.jobTitle,
      professionalLevel: entry.professionalRole.professionalLevel,
      industry: entry.professionalRole.industry,
      jobContent: entry.jobContent,
      tools: entry.tools,
    });

    const analysisResult = {
      summary: analysis.summary,
      actions: analysis.actions,
      skills: analysis.skills,
      tools: analysis.tools,
      impact: analysis.impact,
      cvStatement: analysis.cvStatement,
    };

    const executionMetadata = {
      provider: analysis.provider,
      model: analysis.model,
      usage: {
        inputTokens: analysis.usage?.inputTokens ?? 0,
        outputTokens: analysis.usage?.outputTokens ?? 0,
        totalTokens: analysis.usage?.totalTokens ?? 0,
      },
      costUsd: analysis.costUsd ?? 0,
    };

    const result = await analysisRepository.completeAnalysis(
      sessionId,
      entry.id,
      userId,
      analysisResult,
      executionMetadata,
      {
        userId,
        workEntryId: entry.id,
        statement: analysis.cvStatement,
        skills: analysis.skills,
      }
    );

    const tokens = analysis.usage?.totalTokens ?? 0;

    appEvents.emit(ANALYSIS_EVENTS.COMPLETED, {
      userId,
      workEntryId: entry.id,
      analysisSessionId: sessionId,
      provider: analysis.provider,
      model: analysis.model,
      inputTokens: analysis.usage?.inputTokens ?? 0,
      outputTokens: analysis.usage?.outputTokens ?? 0,
      tokens,
      costUsd: analysis.costUsd ?? 0,
      metadata: { summary: analysis.summary, workEntryId: entry.id },
    });

    return result;
  },

  async failAnalysis(
    sessionId: string,
    entryId: string,
    userId: string,
    errorMessage: string
  ) {
    return analysisRepository.failSession(
      sessionId,
      entryId,
      userId,
      errorMessage
    );
  },


  async getAnalysisStatus(
  entryId: string,
  sessionId: string,
  userId: string
) {
  const session = await analysisRepository.findSession(
    sessionId,
    entryId,
    userId
  );

  if (!session) {
    throw new NotFoundError('Analysis session not found');
  }

  return {
    entryId,
    sessionId: session.id,
    status: session.status,
  };
},
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
//   async analyseEntry(entryId: string, userId: string) {
//     const entry = await analysisRepository.findWorkEntry(entryId, userId);

//     if (!entry) {
//       throw new NotFoundError('Work entry not found');
//     }

//     const session = await analysisRepository.createSession(entry.id);

//     try {
//       const analysis = await aiService.analyzeWorkEntry({
//         jobRole: entry.professionalRole.jobTitle,
//         professionalLevel: entry.professionalRole.professionalLevel,
//         industry: entry.professionalRole.industry,
//         jobContent: entry.jobContent,
//         tools: entry.tools,
//       });

//       const achievement = await achievementRepository.createAchievement({
//         userId,
//         workEntryId: entry.id,
//         analysisSessionId: session.id,
//         statement: analysis.cvStatement,
//         skills: analysis.skills,
//       });

//       const analysisResult = {
//         summary: analysis.summary,
//         actions: analysis.actions,
//         skills: analysis.skills,
//         tools: analysis.tools,
//         impact: analysis.impact,
//         cvStatement: analysis.cvStatement,
        
//       };

//       const metadata = {
//         provider: analysis.provider,
//         model: analysis.model,
//         usage: {
//           inputTokens: analysis.usage?.inputTokens ?? 0,
//           outputTokens: analysis.usage?.outputTokens ?? 0,
//           totalTokens: analysis.usage?.totalTokens ?? 0,
//         },
//         costUsd: analysis.costUsd ?? 0,
//       };

//       const completed = await analysisRepository.completeSession(
//   session.id,
//   entry.id,
//   userId,
//   analysisResult,
//   metadata,
//     {
//     userId,
//     workEntryId: entry.id,
//     statement: analysis.cvStatement,
//     skills: analysis.skills,
//   }
// );

// appEvents.emit(ANALYSIS_EVENTS.COMPLETED, {
//   userId,
//   workEntryId: entry.id,
//   analysisSessionId: session.id,
//   provider: analysis.provider,
//   model: analysis.model,
//   inputTokens: analysis.usage?.inputTokens ?? 0,
//   outputTokens: analysis.usage?.outputTokens ?? 0,
//   tokens: analysis.usage?.totalTokens ?? 0,
//   costUsd: analysis.costUsd ?? 0,
//   metadata: {
//     summary: analysis.summary,
//     workEntryId: entry.id,
//   },
// });

// return {
//   workEntryId: entry.id,
//   analysisSessionId: session.id,
//   status: 'completed',
//   analysis: {
//     summary: analysis.summary,
//     actions: analysis.actions,
//     tools: analysis.tools,
//     impact: analysis.impact,
//   },
//   achievement: {
//     id: achievement.id,
//     statement: achievement.statement,
//     skills: achievement.skills,
//     status: achievement.status,
//     createdAt: achievement.createdAt,
//   },
// }

//     } catch (error) {
//       await analysisRepository.failSession(
//         session.id,
//         entry.id,
//         userId,
//         error instanceof Error ? error.message : 'Analysis failed'
//       );

//       throw new AppError(
//         "We couldn't complete your analysis. Please try again.",
//         500,
//         'ANALYSIS_FAILED'
// );
//     }
//   },

    async listAnalysesForEntry(entryId: string, userId: string) {
      const entry = await analysisRepository.findWorkEntry(entryId, userId);

      if (!entry) {
        throw new NotFoundError('Work entry not found');
      }

      const sessions = await analysisRepository.listSessionsForWorkEntry(entry.id, userId);

      return sessions;
    },
};
