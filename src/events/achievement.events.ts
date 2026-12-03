import { appEvents } from '../lib/events';
import { usageLogRepository } from '../repositories/usageLog.repository';

export const ACHIEVEMENT_EVENTS = {
  REGENERATED: 'achievement:regenerated',
} as const;

appEvents.on(ACHIEVEMENT_EVENTS.REGENERATED, async (data: any) => {
  try {
    const userId = data?.userId;

    if (!userId) {
      return;
    }

    const tokens = Number(data?.tokens ?? 0);
    const costUsd = Number(data?.costUsd ?? 0);

    await usageLogRepository.create({
      userId: String(userId),
      action: 'achievement_regenerated',
      tokens: Number.isFinite(tokens) ? tokens : 0,
      costUsd: Number.isFinite(costUsd) ? costUsd : 0,
      metadata: JSON.stringify({
        achievementId: data?.achievementId ?? null,
        versionId: data?.versionId ?? null,
        provider: data?.provider ?? null,
        model: data?.model ?? null,
        regeneratedAt: new Date().toISOString(),
        ...(data?.metadata ?? {}),
      }),
    });
  } catch (error) {
    console.error('Failed to log achievement regeneration usage:', error);
  }
});
