import type { NextFunction, Request, Response } from 'express';
import { successResponse } from '../lib/apiResponse';
import * as authService from '../services/auth.service';

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await authService.register({
      ...req.body,
      correlationId: (req as any).correlationId,
    });
    res.status(201).json(successResponse(user, 'User registered successfully'));
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.login({
      ...req.body,
      deviceInfo: req.headers['user-agent'],
    });
    res.json(successResponse(result, 'Login successful'));
  } catch (error) {
    next(error);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.refresh(req.body.refreshToken);
    res.json(successResponse(result, 'Tokens refreshed successfully'));
  } catch (error) {
    next(error);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.logout(req.body.refreshToken);
    res.json(successResponse({ loggedOut: true }, 'Logged out'));
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = (res.locals.validatedBody ?? req.body) as { email: string };
    const result = await authService.forgotPassword(body.email);
    res.json(successResponse(result, 'If the email exists, reset instructions have been sent'));
  } catch (error) { next(error); }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = (res.locals.validatedBody ?? req.body) as { token: string; newPassword: string };
    const result = await authService.resetPassword(body.token, body.newPassword);
    res.json(successResponse(result, 'Password reset successfully'));
  } catch (error) { next(error); }
}

export async function verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = (res.locals.validatedBody ?? req.body) as { token: string };
    const result = await authService.verifyEmail(body.token);
    res.json(successResponse(result, 'Email verified successfully'));
  } catch (error) { next(error); }
}

export async function resendEmailVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = (res.locals.validatedBody ?? req.body) as { email: string };
    const result = await authService.resendEmailVerification(body.email);
    res.json(successResponse(result, 'If the email exists and is unverified, a verification email has been sent'));
  } catch (error) { next(error); }
}
