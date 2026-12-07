import crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../lib/password';
import { ConflictError, NotFoundError, UnauthorizedError } from '../lib/errors';
import { config } from '../config/env';
import { removeLocalAvatar, storeAvatar } from '../infrastructure/storage/avatarStorage';
import { queuePasswordReset } from '../queues/passwordReset.queue';
import { logger } from '../lib/logger';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function getProfile(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      emailVerifiedAt: true,
      avatarUrl: true,
      tier: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!user) throw new NotFoundError('User not found');
  return user;
}

export async function updateProfile(userId: string, data: { firstName?: string; lastName?: string }) {
  await getProfile(userId);
  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      emailVerifiedAt: true,
      avatarUrl: true,
      tier: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.deletedAt) throw new NotFoundError('User not found');

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw new UnauthorizedError('Current password is incorrect');

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.refreshToken.deleteMany({ where: { userId } }),
  ]);

  return { passwordChanged: true };
}

export async function uploadAvatar(userId: string, file: Express.Multer.File) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.deletedAt) throw new NotFoundError('User not found');

  const avatarUrl = await storeAvatar(file);
  await removeLocalAvatar(user.avatarUrl);
  await prisma.user.update({ where: { id: userId }, data: { avatarUrl } });
  return { avatarUrl };
}

export async function removeAvatar(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.deletedAt) throw new NotFoundError('User not found');

  await removeLocalAvatar(user.avatarUrl);
  await prisma.user.update({ where: { id: userId }, data: { avatarUrl: null } });
  return { avatarUrl: null };
}

export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (user && user.isActive && !user.deletedAt) {
    try {
      await queuePasswordReset({
        userId: user.id,
        email: user.email,
      });
    } catch (error) {
      logger.error(
        { userId: user.id, error: error instanceof Error ? error.message : String(error) },
        'Failed to queue password reset email',
      );
    }
  }

  return { resetRequested: true };
}

export async function resetPassword(token: string, newPassword: string) {
  const tokenHash = hashToken(token);
  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!resetToken || resetToken.expiresAt < new Date()) {
    await prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
    throw new ConflictError('Password reset token is invalid or expired');
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetToken.userId },
      data: { passwordHash },
    }),
    prisma.refreshToken.deleteMany({ where: { userId: resetToken.userId } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: resetToken.userId } }),
  ]);

  return { passwordReset: true };
}
