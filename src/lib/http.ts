import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AuthError } from './auth';

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      error: message,
      ...(details !== undefined ? { details } : {}),
    },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return jsonError(err.message, err.status);
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return jsonError(
      first?.message || 'Validation failed.',
      400,
      err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    );
  }
  console.error('[API Error]', err);
  return jsonError('An unexpected server error occurred.', 500);
}
