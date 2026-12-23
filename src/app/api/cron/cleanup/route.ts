import { createHash, timingSafeEqual } from 'node:crypto';

import { runFullCleanup } from '@/lib/cleanup/service';
import { getServerEnv } from '@/lib/env';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { NO_STORE_HEADERS } from '@/lib/http/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function secureEquals(a: string, b: string): boolean {
  const digestA = createHash('sha256').update(a, 'utf8').digest();
  const digestB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(digestA, digestB);
}

export async function GET(request: Request) {
  try {
    const env = getServerEnv();
    const authorization = request.headers.get('authorization') ?? '';
    const expected = `Bearer ${env.CRON_SECRET}`;

    if (!secureEquals(authorization, expected)) {
      return jsonOk(
        { error: { code: 'UNAUTHENTICATED', message: 'Não autorizado.' } },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const summary = await runFullCleanup();
    return jsonOk(summary, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
