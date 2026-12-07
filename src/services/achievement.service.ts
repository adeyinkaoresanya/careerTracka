import { NotFoundError, ConflictError} from '../lib/errors';
import {
  achievementRepository,
  type ListAchievementsOptions,
} from '../repositories/achievement.repository';
import { appEvents } from '../lib/events';
import { ACHIEVEMENT_EVENTS } from '../events/achievement.events';
import { aiService } from './ai.service';

export const achievementService = {
  async listArchivedAchievements(userId: string, page: number, limit: number) {
    const result = await achievementRepository.listArchivedForUser(userId, page, limit);
    return {
      data: result.items,
      meta: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
    };
  },

  async listAchievements(
    userId: string,
    options: ListAchievementsOptions
  ) {
    const result = await achievementRepository.listGroupedForUser(
      userId,
      options
    );

    const groups = new Map(
      result.jobRoles.map(role => [role, [] as typeof result.items])
    );

    for (const achievement of result.items) {
      const role = achievement.workEntry.professionalRole.jobTitle;
      groups.get(role)?.push(achievement);
    }

    const data = result.jobRoles.map(jobRole => ({
      jobRole,
      achievements: groups.get(jobRole) ?? [],
    }));

    return {
      data,
      meta: {
        page: options.page,
        limit: options.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / options.limit),
      },
    };
  },

  async getAchievementForUser(id: string, userId: string) {
    const achievement = await achievementRepository.findByIdForUser(
      id,
      userId
    );

    if (!achievement) {
      throw new NotFoundError('Achievement not found');
    }

    return achievement;
  },

  async updateAchievement(
    id: string,
    userId: string,
    data: {
      statement?: string;
      skills?: string[];
    }
  ) {
    await this.getAchievementForUser(id, userId);

    const achievement = await achievementRepository.updateById(
      id,
      userId,
      data
    );

    if (!achievement) {
      throw new NotFoundError('Achievement not found');
    }

    return achievement;
  },

  async approveAchievement(id: string, userId: string) {
    await this.getAchievementForUser(id, userId);

    const achievement = await achievementRepository.approveById(
      id,
      userId
    );

    if (!achievement) {
      throw new NotFoundError('Achievement not found');
    }

    return achievement;
  },

  async archiveAchievement(id: string, userId: string) {
    await this.getAchievementForUser(id, userId);

    const result = await achievementRepository.archive(id, userId);

    if (result.count === 0) {
      throw new NotFoundError('Achievement not found');
    }

    return {
      id,
      archived: true,
      message: 'Achievement archived successfully',
    };
  },

  async restoreAchievement(id: string, userId: string) {
    const result = await achievementRepository.restore(id, userId);

    if (result.count === 0) {
      throw new NotFoundError('Archived achievement not found');
    }

    return {
      id,
      archived: false,
      message: 'Achievement restored successfully',
    };
  },

  async deleteAchievement(id: string, userId: string) {
    const result = await achievementRepository.softDelete(id, userId);

    if (result.count === 0) {
      throw new NotFoundError('Achievement not found');
    }

    return {
      id,
      deleted: true,
      message: 'Achievement deleted successfully',
    };
  },


// async regenerateAchievement(
//   id: string,
//   userId: string,
//   feedback: string
// ) {
//   const achievement =
//     await achievementRepository.findAchievementForRegeneration(
//       id,
//       userId
//     );

//   if (!achievement) {
//     throw new NotFoundError('Achievement not found');
//   }

//   const workEntry = achievement.workEntry;
//   const professionalRole = workEntry.professionalRole;

//   const generated = await aiService.regenerateAchievement({
//     jobRole: professionalRole.jobTitle,
//     professionalLevel: professionalRole.professionalLevel,
//     industry: professionalRole.industry,
//     jobContent: workEntry.jobContent,
//     tools: workEntry.tools,
//     currentStatement: achievement.statement,
//     currentSkills: achievement.skills as string[],
//     feedback,
//   });

//   const version = await achievementRepository.createVersion({
//     achievementId: id,
//     statement: generated.statement,
//     skills: generated.skills,
//     feedback,
//   });

//   return {
//     achievementId: id,
//     version,
//     metadata: {
//       provider: generated.provider,
//       model: generated.model,
//       usage: generated.usage,
//       costUsd: generated.costUsd,
//     },
//   };
// },
// async acceptAchievementVersion(
//   id: string,
//   versionId: string,
//   userId: string
// ) {
//   const achievement = await achievementRepository.acceptVersion(
//     id,
//     versionId,
//     userId
//   );

//   if (!achievement) {
//     throw new NotFoundError('Achievement or generated version not found');
//   }

//   return achievement;
// },



async regenerateAchievement(
  id: string,
  userId: string,
  feedback: string
) {
  // 1. Retrieve achievement and original work context
  const achievement =
    await achievementRepository.findAchievementForRegeneration(
      id,
      userId
    );

  if (!achievement) {
    throw new NotFoundError('Achievement not found');
  }

  // 2. Only drafts can be regenerated
  if (achievement.status !== 'draft') {
    throw new ConflictError(
      'Only draft achievements can be regenerated'
    );
  }

  // 3. Check regeneration limit before calling AI
  const latestVersion =
    await achievementRepository.findLatestVersion(id);

  if (latestVersion && latestVersion.version >= 3) {
    throw new ConflictError(
      'Maximum regeneration attempts reached'
    );
  }

  // 4. Retrieve original work context
  const workEntry = achievement.workEntry;
  const professionalRole = workEntry.professionalRole;

  // 5. Generate improved achievement
  const generated = await aiService.regenerateAchievement({
    jobRole: professionalRole.jobTitle,
    professionalLevel: professionalRole.professionalLevel,
    industry: professionalRole.industry,
    jobContent: workEntry.jobContent,
    tools: workEntry.tools,
    currentStatement: achievement.statement,
    currentSkills: achievement.skills as string[],
    feedback,
  });

  appEvents.emit(ACHIEVEMENT_EVENTS.REGENERATED, {
  userId,
  achievementId: id,
  tokens: generated.usage?.totalTokens ?? 0,
  costUsd: generated.costUsd ?? 0,
  provider: generated.provider,
  model: generated.model,
});

  // 6. Persist generated alternative
  const version = await achievementRepository.createVersion({
    achievementId: id,
    userId,
    statement: generated.statement,
    skills: generated.skills,
    feedback,
  });

  // Another request may have consumed the final attempt
  // or the achievement may have changed during generation.
  if (!version) {
    throw new ConflictError(
      'Achievement can no longer be regenerated. Please refresh and try again.'
    );
  }

  // 7. Return alternative without changing canonical achievement
  return {
    achievementId: id,
    version,
  };
},



async acceptAchievementVersion(
  id: string,
  versionId: string,
  userId: string
) {
  const achievement = await achievementRepository.findByIdForUser(
    id,
    userId
  );

  if (!achievement) {
    throw new NotFoundError('Achievement not found');
  }

  if (achievement.status !== 'draft') {
    throw new ConflictError(
      'Only draft achievements can accept regenerated versions'
    );
  }

  const updated = await achievementRepository.acceptVersion(
    id,
    versionId,
    userId
  );

  if (!updated) {
    throw new ConflictError(
      'This version is no longer available for acceptance'
    );
  }

  return updated;
},
};














































// import { NotFoundError } from '../lib/errors';
// import { achievementRepository, type ListAchievementsOptions } from '../repositories/achievement.repository';

// export const achievementService = {
//   // async listAchievements(userId: string, options: ListAchievementsOptions) {
//   //   return achievementRepository.listForUser(userId, options);
//   // },


//   async listAchievements(userId: string, options: ListAchievementsOptions) {
//   const result = await achievementRepository.listGroupedForUser(
//     userId,
//     options
//   );

//   const groups = new Map(
//     result.jobRoles.map(role => [role, [] as typeof result.items])
//   );

//   for (const achievement of result.items) {
//     const role = achievement.workEntry.professionalRole.jobTitle;
//     groups.get(role)?.push(achievement);
//   }

//   const data = result.jobRoles.map(jobRole => ({
//     jobRole,
//     achievements: groups.get(jobRole) ?? [],
//   }));

//   return {
//     data,
//     meta: {
//       page: options.page,
//       limit: options.limit,
//       total: result.total,
//       totalPages: Math.ceil(result.total / options.limit),
//     },
//   };
// },

//   async getAchievementForUser(id: string, userId: string) {
//     const achievement = await achievementRepository.findByIdForUser(id, userId);

//     if (!achievement) {
//       throw new NotFoundError('Achievement not found');
//     }

//     return achievement;
//   },

//   async updateAchievement(
//     id: string,
//     userId: string,
//     data: {
//       statement?: string;
//       status?: 'draft' | 'approved' | 'rejected';
//       skills?: string[];
//     }
//   ) {
//     const existing = await achievementRepository.findByIdForUser(id, userId);

//     if (!existing) {
//       throw new NotFoundError('Achievement not found');
//     }

//     return achievementRepository.updateById(id, userId, data);
//   },

//   async archiveAchievement(id: string, userId: string) {
//     const existing = await achievementRepository.findByIdForUser(id, userId);

//     if (!existing) {
//       throw new NotFoundError('Achievement not found');
//     }

//     const achievement = await achievementRepository.softDelete(id, userId);

//     if (!achievement) {
//       throw new NotFoundError('Achievement not found');
//     }

//     return {
//       ...achievement,
//       archived: true,
//       message: 'Achievement archived successfully',
//     };
//   },
// };
