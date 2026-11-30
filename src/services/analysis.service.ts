import { aiService } from '../lib/ai';
import { appEvents } from '../lib/events';
import { NotFoundError } from '../lib/errors';
import { ANALYSIS_EVENTS } from '../events/analysis.events';
import { analysisRepository } from '../repositories/analysis.repository';
import { achievementRepository } from '../repositories/achievement.repository';

export const analysisService = {
  async listAnalysesForEntry(entryId: string, userId: string) {
    const entry = await analysisRepository.findWorkEntry(entryId, userId);

    if (!entry) {
      throw new NotFoundError('Work entry not found');
    }

    const sessions = await analysisRepository.listSessionsForWorkEntry(entry.id, userId);

    return sessions;
  },

  async analyseEntry(entryId: string, userId: string) {
    const entry = await analysisRepository.findWorkEntry(entryId, userId);

    if (!entry) {
      throw new NotFoundError('Work entry not found');
    }

    const session = await analysisRepository.createSession(entry.id);

    try {
      const analysis = await aiService.analyzeWorkEntry({
        jobRole: entry.professionalRole.jobTitle,
        professionalLevel: entry.professionalRole.professionalLevel,
        industry: entry.professionalRole.industry,
        jobContent: entry.jobContent,
        tools: entry.tools,
      });

      const achievement = await achievementRepository.createAchievement({
        userId,
        workEntryId: entry.id,
        analysisSessionId: session.id,
        statement: analysis.cvStatement,
        skills: analysis.skills,
      });

      const sessionPayload = {
        summary: analysis.summary,
        actions: analysis.actions,
        skills: analysis.skills,
        tools: analysis.tools,
        impact: analysis.impact,
        cvStatement: analysis.cvStatement,
        provider: analysis.provider,
        usage: analysis.usage,
        costUsd: analysis.costUsd ?? 0,
      };

      const completedSession = await analysisRepository.completeSession(
        session.id,
        entry.id,
        userId,
        sessionPayload,
        analysis.model
      );

      if (!completedSession) {
        throw new NotFoundError('Analysis session not found');
      }

      const tokens = analysis.usage?.totalTokens ?? 0;
      const costUsd = analysis.costUsd ?? 0;

      appEvents.emit(ANALYSIS_EVENTS.COMPLETED, {
        userId,
        workEntryId: entry.id,
        analysisSessionId: session.id,
        provider: analysis.provider,
        model: analysis.model,
        inputTokens: analysis.usage?.inputTokens ?? 0,
        outputTokens: analysis.usage?.outputTokens ?? 0,
        tokens,
        costUsd,
        metadata: {
          summary: analysis.summary,
          workEntryId: entry.id,
        },
      });

      return {
        session: completedSession,
        achievement,
      };

    } catch (error) {
      await analysisRepository.failSession(
        session.id,
        entry.id,
        userId,
        error instanceof Error ? error.message : 'Analysis failed'
      );

      throw error;
    }
  },
};