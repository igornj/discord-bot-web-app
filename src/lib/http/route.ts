import 'server-only';

import type { ZodType } from 'zod';

import { AppError } from '@/lib/http/errors';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
} as const;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertUuidParam(value: string): string {
  if (!UUID_PATTERN.test(value)) {
    throw new AppError('NOT_FOUND');
  }
  return value;
}

export async function parseJsonBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Corpo da requisição inválido.');
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const field = first?.path?.join('.');
    throw new AppError(
      'VALIDATION_ERROR',
      field ? `Campo inválido: ${field}.` : 'Dados inválidos na requisição.',
    );
  }
  return parsed.data;
}

export function parseLimit(raw: string | null, fallback = 30, max = 100): number {
  if (raw === null || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    throw new AppError('VALIDATION_ERROR', 'Parâmetro limit inválido.');
  }
  return Math.min(value, max);
}
