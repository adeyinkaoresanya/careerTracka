import { appEvents } from '../lib/events';
import { usageLogRepository } from '../repositories/usageLog.repository';

export const PROFESSIONAL_ROLE_EVENTS = {
  CREATED: 'professional-role:created',
  DELETED: 'professional-role:deleted',
} as const;

appEvents.on(PROFESSIONAL_ROLE_EVENTS.CREATED, async (data) => {
  try {
    await usageLogRepository.create({
      userId: data.userId,
      action: 'professional_role_created',
      tokens: 0,
      costUsd: 0,
      metadata: JSON.stringify({
        professionalRoleId: data.professionalRoleId,
        jobTitle: data.jobTitle,
        createdAt: new Date().toISOString(),
      }),
    });
  } catch (error) {
    console.error('Failed to log professional role creation:', error);
  }
});

appEvents.on(PROFESSIONAL_ROLE_EVENTS.DELETED, async (data) => {
  try {
    await usageLogRepository.create({
      userId: data.deletedBy,
      action: 'professional_role_deleted',
      tokens: 0,
      costUsd: 0,
      metadata: JSON.stringify({
        professionalRoleId: data.professionalRoleId,
        jobTitle: data.jobTitle,
        deletedAt: new Date().toISOString(),
      }),
    });
  } catch (error) {
    console.error('Failed to log professional role deletion:', error);
  }
});
