import { prisma } from '../lib/prisma';
import crypto from 'crypto';
import { hashPassword, verifyPassword } from '../lib/password';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../lib/tokens';
import { ConflictError, UnauthorizedError, AppError } from '../lib/errors';
import { queueEmailVerification } from '../queues/emailVerification.queue';
import { logger } from '../lib/logger';

import { appEvents } from '../lib/events';
import { AUTH_EVENTS } from '../events/auth.events';
import * as profileService from './profile.service';


// ── Register ────────────────────────────────────────────────

export async function register(data: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  correlationId?: string;
}) {
  // Check if user already exists
  const existing = await prisma.user.findUnique({
    where: { email: data.email.toLowerCase().trim() },
  });
  if (existing) {
    throw new ConflictError('Email already registered');
  }

  const passwordHash = await hashPassword(data.password);
 
  const user = await prisma.user.create({
    data: {
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: data.email.toLowerCase().trim(),
      passwordHash,
    },
  });

  const defaultRole = await prisma.role.findFirst({
  where: { isDefault: true },
});

if (defaultRole) {
  await prisma.userRole.create({
    data: {
      userId: user.id,
      roleId: defaultRole.id,
    },
  });
}

  appEvents.emit(
    AUTH_EVENTS.USER_REGISTERED,
    {
      id: user.id,
      email: user.email,
      tier: user.tier,
    }
  );

  try {
    const correlationId = (data as { correlationId?: string }).correlationId;
    await queueEmailVerification({
      userId: user.id,
      email: user.email,
      reason: 'registration',
      ...(correlationId ? { correlationId } : {}),
    });
  } catch (error) {
    logger.error(
      { userId: user.id, error: error instanceof Error ? error.message : String(error) },
      'Failed to queue registration email verification',
    );
  }

  return {
    id: user.id,
    email: user.email,
    tier: user.tier,
    emailVerified: false,
    verificationRequired: true,
  };
}

//login

export async function login(data: {
  email: string;
  password: string;
  deviceInfo?: string;
}) {
  const user = await prisma.user.findUnique({
    where: { email: data.email.toLowerCase().trim() },
  });

  // Same error for "user not found" and "wrong password"
  // This prevents user enumeration attacks
  if (!user || !user.isActive) {
    appEvents.emit(AUTH_EVENTS.LOGIN_FAILED, {
      email: data.email,
      deviceInfo: data.deviceInfo,
      reason: 'user_not_found',
    });
    throw new UnauthorizedError('Invalid credentials');
  }

  const valid = await verifyPassword(data.password, user.passwordHash);
  if (!valid) {
    appEvents.emit(AUTH_EVENTS.LOGIN_FAILED, {
      email: data.email,
      deviceInfo: data.deviceInfo,
      reason: 'wrong_password',
    });
    throw new UnauthorizedError('Invalid credentials');
  }

  if (!user.emailVerifiedAt) {
    throw new AppError(
      'Email address is not verified',
      403,
      'EMAIL_NOT_VERIFIED',
      { email: user.email }
    );
  }

  // Generate tokens
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Store the refresh token hash (never store the raw token)
  const tokenHash = crypto
    .createHash('sha256')
    .update(refreshToken)
    .digest('hex');

  // We need a RefreshToken model for this.
  // Add it to your schema if you haven't already.
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: tokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  appEvents.emit(AUTH_EVENTS.USER_LOGGED_IN, {
    userId: user.id,
    deviceInfo: data.deviceInfo,
  });

  return {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, tier: user.tier },
  };
}


// ── Refresh ───────────────────────────────────────────────

export async function refresh(rawRefreshToken: string) {
  // Verify the JWT signature and expiration
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new UnauthorizedError('Invalid refresh token');
  }

  if (payload.type !== 'refresh') {
    throw new UnauthorizedError('Invalid refresh token');
  }

  // Check if this token exists in the database (not revoked)
  const tokenHash = crypto
    .createHash('sha256')
    .update(rawRefreshToken)
    .digest('hex');

  const stored = await prisma.refreshToken.findUnique({
    where: { token: tokenHash },
  });

  if (
    !stored ||
    stored.userId !== payload.sub ||
    stored.expiresAt < new Date()
  ) {
    throw new UnauthorizedError('Refresh token expired or revoked');
  }

  // Get the user
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
  });
  if (!user || !user.isActive) {
    throw new UnauthorizedError('Refresh token is no longer valid');
  }
  if (!user.emailVerifiedAt) {
    throw new AppError(
      'Email address is not verified',
      403,
      'EMAIL_NOT_VERIFIED',
      { email: user.email }
    );
  }

  // Rotate: delete the old token, create a new one
  await prisma.refreshToken.delete({ where: { token: tokenHash } });

  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);
  const newHash = crypto
    .createHash('sha256')
    .update(newRefreshToken)
    .digest('hex');

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: newHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}


// ── Logout ────────────────────────────────────────────────

export async function logout(rawRefreshToken: string) {
  const tokenHash = crypto
    .createHash('sha256')
    .update(rawRefreshToken)
    .digest('hex');

  // Delete the token. If it doesn't exist, that's fine.
  await prisma.refreshToken.deleteMany({
    where: { token: tokenHash },
  });
}

// ── Password Reset ────────────────────────────────────────

export async function forgotPassword(email: string) {
  return profileService.forgotPassword(email);
}

export async function resetPassword(token: string, newPassword: string) {
  return profileService.resetPassword(token, newPassword);
}

// ── Email Verification ────────────────────────────────────

export async function verifyEmail(token: string) {
  const tokenHash = verificationTokenHash(token);
  const verificationToken = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
  });

  if (!verificationToken || verificationToken.expiresAt < new Date()) {
    await prisma.emailVerificationToken.deleteMany({ where: { tokenHash } });
    throw new AppError(
      'Email verification token is invalid or expired',
      400,
      'EMAIL_VERIFICATION_TOKEN_INVALID'
    );
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: verificationToken.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.deleteMany({
      where: { userId: verificationToken.userId },
    }),
  ]);

  return { emailVerified: true };
}

export async function resendEmailVerification(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (user && user.isActive && !user.deletedAt && !user.emailVerifiedAt) {
    try {
      await queueEmailVerification({
        userId: user.id,
        email: user.email,
        reason: 'resend',
      });
    } catch (error) {
      logger.error(
        { userId: user.id, error: error instanceof Error ? error.message : String(error) },
        'Failed to queue email verification resend',
      );
    }
  }

  return { verificationEmailSent: true };
}

function verificationTokenHash(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

