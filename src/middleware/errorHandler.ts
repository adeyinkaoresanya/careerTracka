import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';
import { scrubSensitiveData, scrubSensitiveString } from '../lib/scrub';
import { errorResponse } from '../lib/apiResponse';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (err instanceof AppError) {
    const scrubbedMessage = scrubSensitiveString(err.message);
    const scrubbedDetails = err.details
      ? scrubSensitiveData(err.details)
      : undefined;
    const scrubbedStack = err.stack
      ? scrubSensitiveString(err.stack)
      : undefined;

    logger.warn(
      {
        code: err.code,
        statusCode: err.statusCode,
        method: req.method,
        path: req.path,
        details: scrubbedDetails,
        stack: scrubbedStack,
      },
      `[${err.code}] ${scrubbedMessage}`
    );

    return res.status(err.statusCode).json(
      errorResponse(err.code, scrubbedMessage, scrubbedDetails)
    );
  }

  // Handle malformed JSON from Express body parser
  if (
    err instanceof SyntaxError &&
    'status' in err &&
    err.status === 400 &&
    'type' in err &&
    err.type === 'entity.parse.failed'
  ) {
    logger.warn(
      {
        code: 'INVALID_JSON',
        statusCode: 400,
        method: req.method,
        path: req.path,
      },
      'Malformed JSON request body'
    );

    return res.status(400).json(
      errorResponse('INVALID_JSON', 'Invalid JSON request body. Please check your JSON syntax.')
    );
  }

  if (err.name === 'MulterError') {
    return res.status(400).json(
      errorResponse('INVALID_UPLOAD', 'Avatar upload is invalid or exceeds the size limit')
    );
  }

  if (err instanceof Error) {
    logger.error(
      {
        name: err.name,
        method: req.method,
        path: req.path,
        message: scrubSensitiveString(err.message),
        stack: err.stack ? scrubSensitiveString(err.stack) : undefined,
      },
      'Unhandled error'
    );
  } else {
    logger.error(
      {
        error: scrubSensitiveData(err),
        method: req.method,
        path: req.path,
      },
      'Unhandled non-Error thrown'
    );
  }

  return res.status(500).json(
    errorResponse('INTERNAL_SERVER_ERROR', 'An unexpected error occurred')
  );
}