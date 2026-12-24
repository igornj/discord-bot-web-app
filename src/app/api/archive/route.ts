import { requireAdmin } from '@/lib/auth/require-user';
import { listArchive } from '@/lib/archive/service';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { NO_STORE_HEADERS, parseLimit } from '@/lib/http/route';
import type { ArchiveListResponse } from '@/types/api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const url = new URL(request.url);
    const cursor = url.searchParams.get('cursor');
    const limit = parseLimit(url.searchParams.get('limit'));
    const result = await listArchive({ cursor, limit });
    const payload: ArchiveListResponse = result;
    return jsonOk(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
