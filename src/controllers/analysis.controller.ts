import type { Request, Response, NextFunction } from 'express';
import { analysisService } from '../services/analysis.service';   
import { successResponse } from '../lib/apiResponse';

export async function listAnalyses(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };
    const analyses = await analysisService.listAnalysesForEntry(
      params.id,
      req.user!.id
    );

    res.json(successResponse(analyses));
  } catch (error) {
    next(error);
  }
}

export async function analyseEntry(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
     const params = (res.locals.validatedParams ?? req.params) as {
      id: string;
    };
    const result = await analysisService.analyseEntry(
      params.id,
      req.user!.id
    );

    const analysisResult = (result.session.analysisResult ?? {}) as Record<string, unknown>;

    const payload = {
      workEntryId: result.session.workEntryId,
      analysisSessionId: result.session.id,
      status: result.session.status,
      model: result.session.model,
      createdAt: result.session.createdAt,
      completedAt: result.session.completedAt,
      analysis: {
        ...analysisResult,
        provider: analysisResult.provider ?? 'ollama',
        usage: analysisResult.usage ?? null,
      },
      achievement: {
        id: result.achievement.id,
        statement: result.achievement.statement,
        status: result.achievement.status,
        skills: result.achievement.skills,
        createdAt: result.achievement.createdAt,
      },
    };

    res.status(200).json(successResponse(payload, 'Entry analysed successfully', {
      processing: { status: result.session.status, analysisSessionId: result.session.id },
      statusUrl: `/api/v1/work/entries/${result.session.workEntryId}/analyses`,
    }));
  } catch (error) {
    next(error);
  }
}