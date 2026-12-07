
import type { Request, Response, NextFunction } from 'express';
import { achievementService } from '../services/achievement.service';
import { successResponse } from '../lib/apiResponse';

export async function listAchievements(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const query = (res.locals.validatedQuery ?? req.query) as {
      page?: number;
      limit?: number;
      status?: 'draft' | 'approved' | 'rejected';
    };

    const result = await achievementService.listAchievements(req.user!.id, {
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      ...(query.status ? { status: query.status } : {}),
    });

    res.json(
      successResponse(result.data, undefined, {
        pagination: {
          page: result.meta.page,
          limit: result.meta.limit,
          total: result.meta.total,
          totalPages: result.meta.totalPages,
        },
      })
    );
  } catch (error) {
    next(error);
  }
}

export async function listArchivedAchievements(req: Request, res: Response, next: NextFunction) {
  try {
    const query = (res.locals.validatedQuery ?? req.query) as { page?: number; limit?: number };
    const result = await achievementService.listArchivedAchievements(
      req.user!.id,
      query.page ?? 1,
      query.limit ?? 20,
    );
    res.json(successResponse(result.data, undefined, {
      pagination: { page: result.meta.page, limit: result.meta.limit, total: result.meta.total, totalPages: result.meta.totalPages },
    }));
  } catch (error) {
    next(error);
  }
}

export async function getAchievement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };

    const achievement = await achievementService.getAchievementForUser(
      params.id,
      req.user!.id
    );

    res.json(successResponse(achievement));
  } catch (error) {
    next(error);
  }
}

export async function updateAchievement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };

    const payload = (res.locals.validatedBody ?? req.body) as {
      statement?: string;
      skills?: string[];
    };

    const achievement = await achievementService.updateAchievement(
      params.id,
      req.user!.id,
      payload
    );

    res.json(successResponse(achievement, 'Achievement updated successfully'));
  } catch (error) {
    next(error);
  }
}

export async function approveAchievement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };

    const achievement = await achievementService.approveAchievement(
      params.id,
      req.user!.id
    );

    res.json(successResponse(achievement, 'Achievement approved successfully'));
  } catch (error) {
    next(error);
  }
}

export async function archiveAchievement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };

    const result = await achievementService.archiveAchievement(
      params.id,
      req.user!.id
    );

    res.json(successResponse(result, 'Achievement archived successfully'));
  } catch (error) {
    next(error);
  }
}

export async function restoreAchievement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };

    const result = await achievementService.restoreAchievement(
      params.id,
      req.user!.id
    );

    res.json(successResponse(result, 'Achievement restored successfully'));
  } catch (error) {
    next(error);
  }
}

export async function deleteAchievement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };

    const result = await achievementService.deleteAchievement(
      params.id,
      req.user!.id
    );

    res.json(successResponse(result, 'Achievement deleted successfully'));
  } catch (error) {
    next(error);
  }
}


export async function regenerateAchievement(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as {
      id: string;
    };

    const body = (res.locals.validatedBody ?? req.body) as {
      feedback: string;
    };

    const result = await achievementService.regenerateAchievement(
      params.id,
      req.user!.id,
      body.feedback
    );

    res.json(
      successResponse(result, 'Achievement regenerated successfully')
    );
  } catch (error) {
    next(error);
  }
}

export async function acceptAchievementVersion(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as {
      id: string;
      versionId: string;
    };

    const achievement = await achievementService.acceptAchievementVersion(
      params.id,
      params.versionId,
      req.user!.id
    );

    res.json(
      successResponse(achievement, 'Achievement version accepted successfully')
    );
  } catch (error) {
    next(error);
  }
}



















// import type { Request, Response, NextFunction } from 'express';
// import { achievementService } from '../services/achievement.service';
// import { successResponse } from '../lib/apiResponse';

// export async function listAchievements(
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) {
//   try {
//     const query = (res.locals.validatedQuery ?? req.query) as {
//       page?: number;
//       limit?: number;
//       status?: 'draft' | 'approved' | 'rejected';
//       sortBy?: 'createdAt' | 'updatedAt' | 'status';
//       sortOrder?: 'asc' | 'desc';
//     };

//     const result = await achievementService.listAchievements(req.user!.id, {
//       page: query.page ?? 1,
//       limit: query.limit ?? 20,
//       ...(query.status ? { status: query.status } : {}),
//       ...(query.sortBy ? { sortBy: query.sortBy } : {}),
//       ...(query.sortOrder ? { sortOrder: query.sortOrder } : {}),
//     });

//     res.json(
//       successResponse(result.data, undefined, {
//         pagination: {
//           page: result.meta.page,
//           limit: result.meta.limit,
//           total: result.meta.total,
//           totalPages: result.meta.totalPages,
//         },
//       })
//     );
//   } catch (error) {
//     next(error);
//   }
// }

// export async function getAchievement(
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) {
//   try {
//     const params = (res.locals.validatedParams ?? req.params) as { id: string };
//     const achievement = await achievementService.getAchievementForUser(
//       params.id,
//       req.user!.id
//     );

//     res.json(successResponse(achievement));
//   } catch (error) {
//     next(error);
//   }
// }

// export async function updateAchievement(
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) {
//   try {
//     const params = (res.locals.validatedParams ?? req.params) as { id: string };
//     const payload = (req.body ?? {}) as {
//       statement?: string;
//       status?: 'draft' | 'approved' | 'rejected';
//       skills?: string[];
//     };

//     const achievement = await achievementService.updateAchievement(
//       params.id,
//       req.user!.id,
//       payload
//     );

//     res.json(successResponse(achievement, 'Achievement updated successfully'));
//   } catch (error) {
//     next(error);
//   }
// }

// export async function archiveAchievement(
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) {
//   try {
//     const params = (res.locals.validatedParams ?? req.params) as { id: string };
//     const achievement = await achievementService.archiveAchievement(
//       params.id,
//       req.user!.id
//     );

//     res.json(successResponse(achievement, 'Achievement archived successfully'));
//   } catch (error) {
//     next(error);
//   }
// }
