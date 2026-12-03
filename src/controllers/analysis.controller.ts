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

    const result = await analysisService.requestAnalysis(
      params.id,
      req.user!.id,
      res.locals.correlationId
    );

    return res.status(202).json(
      successResponse(
        {
          ...result,
          statusUrl: `/api/v1/work/entries/${result.workEntryId}/analyses`,
        },
        'Analysis queued successfully'
      )
    );
  } catch (error) {
    next(error);
  }
}


export async function getAnalysisStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {

    const params = (res.locals.validatedParams ?? req.params) as {
  entryId: string;
  sessionId: string;
};

const result = await analysisService.getAnalysisStatus(
  params.entryId,
  params.sessionId,
  req.user!.id
);

    return res.status(200).json(
      successResponse(result, 'Analysis status retrieved successfully')
    );
  } catch (error) {
    next(error);
  }
}









// export async function analyseEntry(
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) {
//   try {
//     const params = (res.locals.validatedParams ?? req.params) as {
//       id: string;
//     };

//     const result = await analysisService.analyseEntry(
//       params.id,
//       req.user!.id,
//       res.locals.correlationId
//     );

//     res.status(200).json(
//       successResponse(result, 'Entry analysed successfully')
//     );
//   } catch (error) {
//     next(error);
//   }
// }
