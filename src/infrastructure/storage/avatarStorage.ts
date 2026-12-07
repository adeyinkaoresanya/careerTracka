import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../../config/env';

export async function storeAvatar(file: Express.Multer.File): Promise<string> {
  if (config.AVATAR_STORAGE === 'cloudinary') {
    if (!config.CLOUDINARY_CLOUD_NAME || !config.CLOUDINARY_API_KEY || !config.CLOUDINARY_API_SECRET) {
      throw new Error('Cloudinary configuration is incomplete');
    }

    cloudinary.config({
      cloud_name: config.CLOUDINARY_CLOUD_NAME,
      api_key: config.CLOUDINARY_API_KEY,
      api_secret: config.CLOUDINARY_API_SECRET,
      secure: true,
    });

    const uploaded = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'careertracka/avatars', resource_type: 'image', overwrite: true },
        (error, result) => {
          if (error || !result) reject(error ?? new Error('Avatar upload failed'));
          else resolve({ secure_url: result.secure_url });
        },
      );
      stream.end(file.buffer);
    });

    return uploaded.secure_url;
  }

  await fs.mkdir(config.AVATAR_UPLOAD_DIR, { recursive: true });
  const extension = path.extname(file.originalname).toLowerCase() || '.jpg';
  const filename = `${crypto.randomUUID()}${extension}`;
  await fs.writeFile(path.join(config.AVATAR_UPLOAD_DIR, filename), file.buffer);
  return `/uploads/avatars/${filename}`;
}

export async function removeLocalAvatar(avatarUrl: string | null): Promise<void> {
  if (!avatarUrl?.startsWith('/uploads/avatars/')) return;
  const filename = path.basename(avatarUrl);
  await fs.rm(path.join(config.AVATAR_UPLOAD_DIR, filename), { force: true });
}
