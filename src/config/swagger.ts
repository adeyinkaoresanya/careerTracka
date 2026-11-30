import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'DocuChat API',
      version: '1.0.0',
      description: 'AI-Powered Document Q&A System',
    },
    servers: [
      { url: '/api/v1', description: 'Version 1' }, // This can point to another environment for testing out so developers dont touch the production database
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        ApiError: {
          type: 'object',
          required: ['success', 'error'],
          properties: {
            success: { type: 'boolean', enum: [false], example: false },
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: {
                code: { type: 'string', example: 'VALIDATION_ERROR' },
                message: { type: 'string', example: 'Request validation failed' },
                details: {},
              },
            },
          },
        },
        ApiSuccess: {
          type: 'object',
          required: ['success', 'data'],
          properties: {
            success: { type: 'boolean', enum: [true], example: true },
            message: { type: 'string' },
            data: {},
            meta: { type: 'object', additionalProperties: true },
          },
        },
        Pagination: {
          type: 'object',
          required: ['page', 'limit', 'total', 'totalPages'],
          properties: {
            page: { type: 'integer', minimum: 1, example: 1 },
            limit: { type: 'integer', minimum: 1, example: 20 },
            total: { type: 'integer', minimum: 0, example: 42 },
            totalPages: { type: 'integer', minimum: 0, example: 3 },
          },
        },
        ApiPaginationMeta: {
          type: 'object',
          required: ['pagination'],
          properties: {
            pagination: { $ref: '#/components/schemas/Pagination' },
          },
        },
        ProcessingState: {
          type: 'object',
          required: ['status'],
          properties: {
            status: { type: 'string', enum: ['queued', 'pending', 'processing', 'completed', 'failed'], example: 'completed' },
            entryId: { type: 'string' },
            jobId: { type: 'string' },
            analysisSessionId: { type: 'string' },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Health', description: 'API health checks' },
      { name: 'Authentication', description: 'User authentication' },
      { name: 'Work Entries', description: 'Manage weekly work entries' },
      { name: 'Analysis', description: 'AI-powered work analysis' },
      { name: 'Achievements', description: 'Manage career achievements' },
    ],
  },
  apis: ['./src/routes/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);

