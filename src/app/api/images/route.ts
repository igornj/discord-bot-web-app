import { requireEligibleUser } from '@/lib/auth/require-user';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { NO_STORE_HEADERS, parseLimit } from '@/lib/http/route';
import { listAvailableImages } from '@/lib/gallery/queries';
import type { GalleryListResponse } from '@/types/api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await requireEligibleUser();
    const url = new URL(request.url);
    const cursor = url.searchParams.get('cursor');
    const limit = parseLimit(url.searchParams.get('limit'));

    const result = await listAvailableImages({ user, cursor, limit });
    const payload: GalleryListResponse = result;
    return jsonOk(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
