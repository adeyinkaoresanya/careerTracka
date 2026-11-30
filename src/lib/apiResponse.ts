import type { ApiError, ApiSuccess } from '../types/apiResponse';

export function successResponse<T>(
  data: T,
  message?: string,
  meta?: Record<string, unknown>
): ApiSuccess<T> {
  return {
    success: true,
    ...(message ? { message } : {}),
    data,
    ...(meta ? { meta } : {}),
  };
}

export function errorResponse(
  code: string,
  message: string,
  details?: unknown
): ApiError {
  return {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
}
