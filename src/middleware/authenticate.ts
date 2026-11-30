import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../lib/tokens';
import { errorResponse } from '../lib/apiResponse';

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: string };
    }
  }
}

export function authenticate(
  req: Request, res: Response, next: NextFunction
) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json(errorResponse('UNAUTHORIZED', 'No token provided'));
  }

  const token = header.split(' ')[1];

  if (!token) {
    return res.status(401).json(errorResponse('UNAUTHORIZED', 'No token provided'));
  }

  try {
    const payload = verifyAccessToken(token);

    // Make sure it's an access token, not a refresh token
    if (payload.type !== 'access') {
      return res.status(401).json(errorResponse('UNAUTHORIZED', 'Invalid token type'));
    }

    // Attach user context to the request
    req.user = { id: payload.sub, role: payload.role };
    next();

  } catch (error: any) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json(errorResponse('TOKEN_EXPIRED', 'Token expired'));
    }
    return res.status(401).json(errorResponse('UNAUTHORIZED', 'Invalid token'));
  }
}
