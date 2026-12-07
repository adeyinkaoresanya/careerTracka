import type { NextFunction, Request, Response } from 'express';
import { successResponse } from '../lib/apiResponse';
import * as profileService from '../services/profile.service';

export async function getProfile(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(successResponse(await profileService.getProfile(req.user!.id)));
  } catch (error) { next(error); }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const body = (res.locals.validatedBody ?? req.body) as { firstName?: string; lastName?: string };
    res.json(successResponse(await profileService.updateProfile(req.user!.id, body), 'Profile updated successfully'));
  } catch (error) { next(error); }
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const body = (res.locals.validatedBody ?? req.body) as { currentPassword: string; newPassword: string };
    res.json(successResponse(await profileService.changePassword(req.user!.id, body.currentPassword, body.newPassword), 'Password changed successfully'));
  } catch (error) { next(error); }
}

export async function uploadAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new Error('Avatar file is required');
    res.json(successResponse(await profileService.uploadAvatar(req.user!.id, req.file), 'Profile picture updated successfully'));
  } catch (error) { next(error); }
}

export async function removeAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(successResponse(await profileService.removeAvatar(req.user!.id), 'Profile picture removed successfully'));
  } catch (error) { next(error); }
}
