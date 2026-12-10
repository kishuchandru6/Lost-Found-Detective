import { describe, expect, it } from 'vitest';
import { reportCreateSchema, sanitizeText } from '@/lib/validation';
import {
  detectImageMimeFromBytes,
  isSafeStorageKey,
  LocalDiskStorageProvider,
  validateImageBuffer,
} from '@/lib/storage';
import { MAX_IMAGE_SIZE_BYTES } from '@/lib/constants';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// Minimal valid PNG header (8 bytes) + padding
const VALID_PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(16, 0x00),
]);

// Minimal valid JPEG header + padding
const VALID_JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(16, 0x00),
]);

describe('Report validation & sanitization', () => {
  it('accepts a valid lost item report and trims/sanitizes text', () => {
    const parsed = reportCreateSchema.parse({
      type: 'LOST',
      title: '  Silver Laptop Charger \u0007 ',
      category: 'Electronics',
      description: '65W USB-C power adapter left near the seminar room table.',
      color: 'White',
      brand: 'Anker',
      eventDate: new Date().toISOString(),
      locationText: 'Engineering Hall Room 204',
      latitude: '37.7793',
      longitude: '-122.4192',
      privateVerificationDetails: 'Has a small green electrical tape strip near the plug.',
      contactPreference: 'IN_APP_ONLY',
    });

    expect(parsed.title).toBe('Silver Laptop Charger');
    expect(parsed.latitude).toBeCloseTo(37.7793, 4);
    expect(parsed.longitude).toBeCloseTo(-122.4192, 4);
  });

  it('accepts a valid report when optional fields (brand, color, coordinates) are omitted', () => {
    const parsed = reportCreateSchema.parse({
      type: 'FOUND',
      title: 'Blue Umbrella',
      category: 'Other',
      description: 'Compact blue umbrella found near the transit station entrance.',
      eventDate: new Date().toISOString(),
      locationText: 'Central Transit Plaza',
      privateVerificationDetails: 'Initials J.K. written inside the strap.',
    });

    expect(parsed.title).toBe('Blue Umbrella');
    expect(parsed.latitude).toBeNull();
    expect(parsed.longitude).toBeNull();
    expect(parsed.color).toBeNull();
    expect(parsed.brand).toBeNull();
  });

  it('rejects invalid categories, short descriptions, and out-of-range coordinates', () => {
    const res = reportCreateSchema.safeParse({
      type: 'FOUND',
      title: 'X',
      category: 'NotACategory',
      description: 'Too short',
      eventDate: 'not-a-date',
      locationText: 'A',
      latitude: 120,
      longitude: -250,
      privateVerificationDetails: 'abc',
    });

    expect(res.success).toBe(false);
  });

  it('strips control characters via sanitizeText', () => {
    expect(sanitizeText('Hello\u0000World\u001F ')).toBe('HelloWorld');
  });
});

describe('Server-side image upload security & storage abstraction', () => {
  it('detects valid JPEG and PNG magic bytes and rejects spoofed MIME types', () => {
    expect(detectImageMimeFromBytes(VALID_PNG)).toBe('image/png');
    expect(detectImageMimeFromBytes(VALID_JPEG)).toBe('image/jpeg');

    // Valid PNG declared as image/png -> accepted
    expect(validateImageBuffer(VALID_PNG, 'image/png').valid).toBe(true);

    // PNG bytes spoofed as image/jpeg -> rejected
    expect(validateImageBuffer(VALID_PNG, 'image/jpeg').valid).toBe(false);

    // Disallowed MIME type (SVG / script) -> rejected
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(validateImageBuffer(svg, 'image/svg+xml').valid).toBe(false);
  });

  it('rejects files exceeding MAX_IMAGE_SIZE_BYTES', () => {
    const oversized = Buffer.concat([
      VALID_PNG,
      Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 10),
    ]);
    const check = validateImageBuffer(oversized, 'image/png');
    expect(check.valid).toBe(false);
  });

  it('blocks path traversal keys and saves files under safe UUID names', async () => {
    expect(isSafeStorageKey('../etc/passwd')).toBe(false);
    expect(isSafeStorageKey('..\\secret.png')).toBe(false);
    expect(isSafeStorageKey('photo.exe')).toBe(false);

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lfd-upload-test-'));
    const provider = new LocalDiskStorageProvider(tempDir);

    try {
      const saved = await provider.saveImage(VALID_PNG, 'image/png');
      expect(isSafeStorageKey(saved.storageKey)).toBe(true);
      expect(saved.storageKey.endsWith('.png')).toBe(true);

      const readBack = await provider.readImage(saved.storageKey);
      expect(readBack).not.toBeNull();
      expect(readBack?.mimeType).toBe('image/png');
      expect(readBack?.buffer.equals(VALID_PNG)).toBe(true);

      // Traversal read returns null
      expect(await provider.readImage('../package.json')).toBeNull();

      await provider.deleteImage(saved.storageKey);
      expect(await provider.readImage(saved.storageKey)).toBeNull();
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });
});
