import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { config } from './config/env';
import { requestLogger } from './middleware/requestLogger';

import {healthRoutes, authRoutes, workEntryRoutes, analysisRoutes, achievementRoutes, professionalRoleRoutes, profileRoutes} from './routes/index';
import './events/auth.events';
import './events/analysis.events';
import './events/workEntry.events';
import './events/professionalRole.events';
import './events/achievement.events';


import { errorHandler } from './middleware/errorHandler';
import { sanitizeInput } from './middleware/sanitize';
//import { authLimiter, apiLimiter } from './middleware/rateLimiter';
// import { metricsMiddleware } from './middleware/metrics';

import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';
import { errorResponse } from './lib/apiResponse';

const app = express();

// === MIDDLEWARE (runs on every request) ===
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      scriptSrc: ["'none'"],
      styleSrc: ["'none'"],
      imgSrc: ["'self'", "data:", "http:", "https:"],
      connectSrc: ["'self'"],
      // Allow Swagger UI if you serve it
      // scriptSrc: ["'self'", "'unsafe-inline'"],
      // styleSrc: ["'self'", "'unsafe-inline'"],
    },
  },
})
);  


const allowedOrigins = [
  // config.FRONTEND_URL || 'http://localhost:3000',
  'http://localhost:3000'
];

// Security headers
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }
  },
  credentials: true,  // Allow cookies/auth headers
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
}
)); 

app.use(express.json());        // Parse JSON request bodies
app.use('/uploads/avatars', express.static(config.AVATAR_UPLOAD_DIR));
app.use(sanitizeInput);
app.use(requestLogger);
// app.use(metricsMiddleware);    // Prometheus metrics

// Serve Swagger UI
app.use('/api-docs', helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}), 
swaggerUi.serve, swaggerUi.setup(swaggerSpec));
// Also serve the raw JSON spec (useful for code generators)
app.get('/api-docs.json', (req, res) => {
  res.json(swaggerSpec);
});

// === HEALTH CHECK ===

app.use(healthRoutes);

// Metrics endpoint (no auth — Prometheus needs to scrape it)
// app.get('/metrics', async (req, res) => {
//   res.set('Content-Type', metricsRegistry.contentType);
//   res.send(await metricsRegistry.metrics());
// });



// === ROUTES (mounted here as you build them) ===
// API v1
//app.use('/api/v1', apiLimiter);
app.use('/api/v1/auth', authRoutes); //add authLimiter here
app.use('/api/v1/work', workEntryRoutes);
app.use('/api/v1/work', analysisRoutes);
app.use('/api/v1/achievements', achievementRoutes);
app.use('/api/v1/roles', professionalRoleRoutes);
app.use('/api/v1/users', profileRoutes);

 
// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json(
    errorResponse('NOT_FOUND', `Route ${req.path} not found`)
  );
});

app.use(errorHandler);

export { app };
