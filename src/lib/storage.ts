import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_SIZE_BYTES } from './constants';

export interface StoredFileResult {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
}

export interface StorageProvider {
  saveImage(buffer: Buffer, declaredMimeType: string): Promise<StoredFileResult>;
  readImage(storageKey: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
  deleteImage(storageKey: string): Promise<void>;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

/**
 * Validates file magic bytes to prevent spoofed MIME types.
 */
export function detectImageMimeFromBytes(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateImageBuffer(
  buffer: Buffer,
  declaredMimeType: string
): { valid: true; mimeType: string } | { valid: false; error: string } {
  if (buffer.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Image exceeds the maximum allowed size of ${Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))} MB.`,
    };
  }
  if (
    !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(declaredMimeType)
  ) {
    return {
      valid: false,
      error: 'Unsupported file type. Only JPEG, PNG, and WebP images are allowed.',
    };
  }
  const detected = detectImageMimeFromBytes(buffer);
  if (!detected || detected !== declaredMimeType) {
    return {
      valid: false,
      error:
        'Image file signature does not match its declared type. Please upload a valid JPEG, PNG, or WebP image.',
    };
  }
  return { valid: true, mimeType: detected };
}

/**
 * Prevents path traversal by only accepting strict UUID + allowed extension storage keys.
 */
const SAFE_STORAGE_KEY_REGEX = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

export function isSafeStorageKey(key: string): boolean {
  return SAFE_STORAGE_KEY_REGEX.test(key);
}

export class LocalDiskStorageProvider implements StorageProvider {
  private readonly baseDir: string;

  constructor(baseDir?: string) {
    const defaultDir =
      process.env.VERCEL === '1'
        ? path.join(os.tmpdir(), 'lost-and-found-uploads')
        : './storage/uploads';
    const configured = baseDir || process.env.UPLOAD_DIR || defaultDir;
    this.baseDir = path.resolve(process.cwd(), configured);
  }

  async saveImage(
    buffer: Buffer,
    declaredMimeType: string
  ): Promise<StoredFileResult> {
    const check = validateImageBuffer(buffer, declaredMimeType);
    if (!check.valid) {
      throw new Error(check.error);
    }

    await fs.mkdir(this.baseDir, { recursive: true });
    const ext = MIME_TO_EXT[check.mimeType];
    const storageKey = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(this.baseDir, storageKey);

    if (!targetPath.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage path.');
    }

    await fs.writeFile(targetPath, buffer);
    return {
      storageKey,
      mimeType: check.mimeType,
      sizeBytes: buffer.length,
    };
  }

  async readImage(
    storageKey: string
  ): Promise<{ buffer: Buffer; mimeType: string } | null> {
    if (!isSafeStorageKey(storageKey)) {
      return null;
    }
    const targetPath = path.resolve(this.baseDir, storageKey);
    if (!targetPath.startsWith(this.baseDir + path.sep)) {
      return null;
    }
    try {
      const buffer = await fs.readFile(targetPath);
      const ext = path.extname(storageKey).toLowerCase();
      return {
        buffer,
        mimeType: EXT_TO_MIME[ext] || 'application/octet-stream',
      };
    } catch {
      return null;
    }
  }

  async deleteImage(storageKey: string): Promise<void> {
    if (!isSafeStorageKey(storageKey)) return;
    const targetPath = path.resolve(this.baseDir, storageKey);
    if (!targetPath.startsWith(this.baseDir + path.sep)) return;
    try {
      await fs.unlink(targetPath);
    } catch {
      // Ignore already-deleted files
    }
  }
}

export const storageProvider: StorageProvider = new LocalDiskStorageProvider();
