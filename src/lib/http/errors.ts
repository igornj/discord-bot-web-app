import { NextResponse } from 'next/server';

import {
  ERROR_MESSAGES,
  ERROR_STATUS,
  type ErrorCode,
} from '@/lib/http/error-catalog';

export { ERROR_MESSAGES, ERROR_STATUS, type ErrorCode };

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;

  constructor(code: ErrorCode, message?: string, options?: { cause?: unknown }) {
    super(message ?? ERROR_MESSAGES[code], options);
    this.name = 'AppError';
    this.code = code;
    this.status = ERROR_STATUS[code];
  }
}

const KNOWN_CODES = new Set<string>(Object.keys(ERROR_STATUS));

/**
 * Converte erros de RPC do Postgres (que usam RAISE EXCEPTION com o código no
 * campo message) ou erros desconhecidos em AppError.
 */
export function normalizeError(error: unknown, fallback: ErrorCode = 'INTERNAL_ERROR'): AppError {
  if (error instanceof AppError) return error;

  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message?: unknown }).message ?? '');
    for (const code of KNOWN_CODES) {
      if (message === code || message.startsWith(`${code}:`) || message.includes(code)) {
        return new AppError(code as ErrorCode, undefined, { cause: error });
      }
    }
  }

  return new AppError(fallback, undefined, { cause: error });
}

export function errorResponse(error: unknown, fallback: ErrorCode = 'INTERNAL_ERROR'): NextResponse {
  const appError = normalizeError(error, fallback);
  if (appError.status >= 500) {
    console.error(`[api] ${appError.code}:`, error);
  }
  return NextResponse.json(
    { error: { code: appError.code, message: appError.message } },
    { status: appError.status },
  );
}

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, init);
}

export { NextResponse };
