import type { NextFunction, Request, Response } from 'express';
import { professionalRoleService } from '../services/professionalRole.service';
import { successResponse } from '../lib/apiResponse';

export async function createProfessionalRole(req: Request, res: Response, next: NextFunction) {
  try {
    const role = await professionalRoleService.createRole(req.user!.id, req.body);
    res.status(201).json(successResponse(role));
  } catch (error) {
    next(error);
  }
}

export async function listProfessionalRoles(req: Request, res: Response, next: NextFunction) {
  try {
    const query = (res.locals.validatedQuery ?? req.query) as {
      page?: number;
      limit?: number;
      isActive?: boolean;
      search?: string;
      sortBy?: 'createdAt' | 'updatedAt' | 'jobTitle';
      sortOrder?: 'asc' | 'desc';
    };

    const result = await professionalRoleService.listRoles(req.user!.id, {
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      ...(query.isActive !== undefined && { isActive: query.isActive }),
      ...(query.search !== undefined && { search: query.search }),
      ...(query.sortBy !== undefined && { sortBy: query.sortBy }),
      ...(query.sortOrder !== undefined && { sortOrder: query.sortOrder }),
    });

    res.json(successResponse(result.data, undefined, {
      pagination: {
        page: result.meta.page,
        limit: result.meta.limit,
        total: result.meta.total,
        totalPages: result.meta.totalPages,
      },
    }));
  } catch (error) {
    next(error);
  }
}

export async function getProfessionalRole(req: Request, res: Response, next: NextFunction) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };
    const role = await professionalRoleService.getRoleForUser(params.id, req.user!.id);
    res.json(successResponse(role));
  } catch (error) {
    next(error);
  }
}

export async function updateProfessionalRole(req: Request, res: Response, next: NextFunction) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };
    const role = await professionalRoleService.updateRole(params.id, req.user!.id, req.body);
    res.json(successResponse(role, 'Professional role updated successfully'));
  } catch (error) {
    next(error);
  }
}

export async function updateProfessionalRoleStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };
    const role = await professionalRoleService.updateRoleStatus(params.id, req.user!.id, req.body.isActive);
    res.json(successResponse({ id: role.id, isActive: role.isActive }, 'Professional role status updated successfully'));
  } catch (error) {
    next(error);
  }
}

export async function deleteProfessionalRole(req: Request, res: Response, next: NextFunction) {
  try {
    const params = (res.locals.validatedParams ?? req.params) as { id: string };
    const result = await professionalRoleService.deleteRole(params.id, req.user!.id);
    res.json(successResponse(result));
  } catch (error) {
    next(error);
  }
}
