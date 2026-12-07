import { z } from 'zod';
import dotenv from 'dotenv';

// Load .env file into process.env
dotenv.config();

// Define the schema: every env var your app needs
const envSchema = z.object({
  // Server
  NODE_ENV: z.enum(['development', 'production', 'test'])
    .default('development'),
    
  PORT: z.coerce.number().default(3000),

  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  FRONTEND_URL: z.string().default('http://localhost:3001'),

  // Authentication
  JWT_ACCESS_SECRET: z.string().min(32,
    'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_SECRET_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET_EXPIRES_IN: z.string().default('7d'),

  // Email (SMTP)
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_SECURE: z.enum(['true', 'false']).optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.email().optional(),

  // AI providers
  AI_PROVIDER: z.enum(['ollama', 'openai']).default('ollama'),
  OPENAI_API_KEY: z.string().optional(),
  OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().default('llama3.2:3b'),

  // Redis (needed from Week 3 onward)
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.coerce.number().optional(),
  REDIS_URL: z.string().optional(),
  REDIS_PASSWORD: z.string().optional(),

  // Profile avatars
  AVATAR_STORAGE: z.enum(['local', 'cloudinary']).default('local'),
  AVATAR_UPLOAD_DIR: z.string().default('uploads/avatars'),
  AVATAR_MAX_BYTES: z.coerce.number().default(5 * 1024 * 1024),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  // Password reset
  PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().default(30),
  EMAIL_VERIFICATION_TOKEN_TTL_MINUTES: z.coerce.number().default(30),
});

// Validate process.env against the schema
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('\n❌ Invalid environment variables:');
  for (const issue of parsed.error.issues) {
  console.error(`- ${issue.path.join('.')}-- ${issue.message}`);
}
  process.exit(1); // Crash immediately, do not start
}

export const config = parsed.data;

// TypeScript now knows the exact shape of config:
// config.PORT        -> number (not string!)
// config.NODE_ENV    -> 'development' | 'production' | 'test'
// config.JWT_ACCESS_SECRET  -> string (guaranteed at least 32 chars)
// config.OPENAI_API_KEY -> string | undefined

