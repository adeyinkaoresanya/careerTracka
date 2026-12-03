import { describe, expect, it } from 'vitest';
import { errorResponse, successResponse } from './apiResponse';

describe('API response helpers', () => {
  it('creates a successful envelope with data and optional message/meta', () => {
    expect(successResponse({ id: '1' }, 'Created', { pagination: { page: 1 } })).toEqual({
      success: true,
      message: 'Created',
      data: { id: '1' },
      meta: { pagination: { page: 1 } },
    });
  });

  it('creates a stable error envelope', () => {
    expect(errorResponse('VALIDATION_ERROR', 'Invalid request', [{ field: 'email' }])).toEqual({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request',
        details: [{ field: 'email' }],
      },
    });
  });
});
