import { NextResponse } from 'next/server';
import { isSafeStorageKey, storageProvider } from '@/lib/storage';

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string }> }
) {
  const { key } = await context.params;
  if (!isSafeStorageKey(key)) {
    return NextResponse.json({ error: 'Invalid file key.' }, { status: 400 });
  }

  const file = await storageProvider.readImage(key);
  if (!file) {
    return NextResponse.json({ error: 'Image not found.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      'Content-Type': file.mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
