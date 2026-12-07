import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    firstName: z.string()
      .trim()
      .min(1, 'First name is required'),
    lastName: z.string()
      .trim()
      .min(1, 'Last name is required'),
    email: z.email('Must be a valid email')
      .transform(v => v.toLowerCase().trim()),
    password: z.string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password cannot exceed 128 characters')
      .regex(/[A-Z]/, 'Must contain an uppercase letter')
      .regex(/[0-9]/, 'Must contain a number')
      .regex(/[^A-Za-z0-9]/, 'Must contain a special character'),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.email(),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string().trim().min(1, 'Verification token is required'),
  }).strict(),
});

export const resendEmailVerificationSchema = z.object({
  body: z.object({
    email: z.email('Must be a valid email').transform(value => value.toLowerCase().trim()),
  }).strict(),
});

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
});
