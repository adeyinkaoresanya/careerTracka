import type { NextFunction, Request, Response } from 'express';
import { logger } from '../lib/logger';
import * as workEntryService from '../services/workEntry.service';
import { successResponse } from '../lib/apiResponse';


export async function createEntry(req: Request, res: Response, next: NextFunction) {
    try {
    logger.info({
            correlationId: req.body.correlationId,
            userId: req.user!.id,
            title: req.body.title,
    }, 'Creating work entry');
        
        const result = await workEntryService.createEntry({
            ...req.body,
            userId: req.user!.id,
            correlationId: (req as any).correlationId,
        });

        res.status(202).json(
  successResponse(
    {
      entry: result.entry,
      analysis: {
        sessionId: result.sessionId,
        status: result.status,
        statusUrl: `/api/v1/work/entries/${result.entry.id}/analyses/${result.sessionId}`,
      },
    },
    'Work entry created and queued for AI analysis'
  )
);
    } catch (error) {
       next(error)
    }
}


export async function getEntry(req: Request, res: Response, next: NextFunction) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };
    const entry = await workEntryService.getEntryForUser(params.id, req.user!.id);
    res.json(successResponse(entry));
  } catch (error) {
    next(error);
  }
}

export async function listEntries(req: Request, res: Response, next: NextFunction) {
  try {
    const query = (res.locals.validatedQuery ?? req.query) as {
      page?: number;
      limit?: number;
      status?: string;
      search?: string;
      sortBy?: 'createdAt' | 'updatedAt';
      sortOrder?: 'asc' | 'desc';
    };

    const options: {
      page: number;
      limit: number;
      status?: string;
      search?: string;
      sortBy?: 'createdAt' | 'updatedAt';
      sortOrder?: 'asc' | 'desc';
    } = {
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    };

    if (query.status) options.status = query.status;
    if (query.search) options.search = query.search;
    if (query.sortBy) options.sortBy = query.sortBy;
    if (query.sortOrder) options.sortOrder = query.sortOrder;

    const result = await workEntryService.listEntries(req.user!.id, options);

    res.json(successResponse(
      result.data,
      undefined,
      {
        pagination: {
          page: result.meta.page,
          limit: result.meta.limit,
          total: result.meta.total,
          totalPages: Math.ceil(result.meta.total / result.meta.limit),
        },
      }
    ));
  } catch (error) {
    next(error);
  }
}

export async function deleteEntry(req: Request, res: Response, next: NextFunction) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };
    const entry = await workEntryService.deleteEntry(params.id, req.user!.id);
    res.json(successResponse(entry, 'Work entry deleted successfully'));
  } catch (error) {
    next(error);
  }
}

export async function updateEntry(req: Request, res: Response, next: NextFunction) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };
    const body = (res.locals.validatedBody ?? req.body) as {
      professionalRoleId?: string;
      title?: string;
      jobContent?: string;
      tools?: string[];
      weekStart?: Date;
      weekEnd?: Date;
      objective?: string;
      outcome?: string;
      supportingEvidence?: string;
    };
    const entry = await workEntryService.updateEntry(params.id, req.user!.id, body);
    res.json(successResponse(entry, 'Work entry updated successfully'));
  } catch (error) {
    next(error);
  }
}

// export async function getDocumentProcessingStatus(req: Request, res: Response, next: NextFunction) {
//   try {
//     const params = (res.locals.validatedParams ?? req.params) as { id: string };
//     const status = await documentService.getDocumentProcessingStatus(params.id, req.user!.id);
//     res.json({ success: true, data: status });
//   } catch (error) {
//     next(error);
//   }
// }
