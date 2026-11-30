import axios, { AxiosError } from 'axios';
import { logger } from '../../lib/logger';

const RETRYABLE_HTTP_STATUSES = new Set([
  408, // Request Timeout
  429, // Too Many Requests
  500, // Internal Server Error
  502, // Bad Gateway
  503, // Service Unavailable
  504, // Gateway Timeout
]);

const RETRYABLE_NETWORK_ERRORS = new Set([
  'ECONNABORTED', // Axios timeout
  'ETIMEDOUT',    // Connection timeout
  'ECONNRESET',   // Connection reset
  'EPIPE',        // Broken connection
  'EAI_AGAIN',    // Temporary DNS failure
]);

// 1. Determine whether an error is worth retrying
function isRetryable(error: unknown): error is AxiosError {
  if (!axios.isAxiosError(error)) return false;

  // Only retry explicitly identified transient network errors
  if (!error.response) {
    return error.code !== undefined &&
      RETRYABLE_NETWORK_ERRORS.has(error.code);
  }

  return RETRYABLE_HTTP_STATUSES.has(error.response.status);
}

// 2. Main retry function
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelayMs?: number;
  } = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    baseDelayMs = 1000,
  } = options;

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new Error('maxAttempts must be a positive integer');
  }

  if (!Number.isFinite(baseDelayMs) || baseDelayMs < 0) {
    throw new Error('baseDelayMs must be a non-negative number');
  }

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (!isRetryable(error) || attempt === maxAttempts) {
        throw error;
      }

      const retryAfterMs = getRetryAfterMs(error);
      const backoffMs = calculateBackoff(attempt, baseDelayMs);

      // Respect Retry-After when supplied
      const delayMs = retryAfterMs ?? backoffMs;

      logger.warn(
        {
          attempt,
          maxAttempts,
          status: error.response?.status,
          errorCode: error.code,
          message: error.message,
          retryAfterMs: delayMs,
        },
        `Attempt ${attempt} failed. Retrying in ${delayMs}ms`
      );

      await delay(delayMs);
    }
  }

  throw lastError;
}

// 3. Utility functions

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function calculateBackoff(
  attempt: number,
  baseDelayMs: number
): number {
  const exponentialDelay = baseDelayMs * Math.pow(2, attempt - 1);

  // Equal jitter: reduces simultaneous retry spikes
  return exponentialDelay / 2 +
    Math.random() * exponentialDelay / 2;
}

function getRetryAfterMs(error: AxiosError): number | null {
  const header = error.response?.headers['retry-after'];

  if (!header) return null;

  const value = Array.isArray(header) ? header[0] : String(header);

  // Retry-After can be seconds or an HTTP date
  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  const date = Date.parse(value);

  if (!Number.isNaN(date)) {
    return Math.max(0, date - Date.now());
  }

  return null;
}
