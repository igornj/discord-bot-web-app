import { requireAdmin } from '@/lib/auth/require-user';
import { restoreImage } from '@/lib/archive/service';
import { mapAvailableImage } from '@/lib/gallery/queries';
import { assertSameOrigin } from '@/lib/http/csrf';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { assertUuidParam, NO_STORE_HEADERS } from '@/lib/http/route';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { RestoreResponse } from '@/types/api';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const { id } = await context.params;
    const imageId = assertUuidParam(id);
    const supabase = createServiceRoleClient();
    const restored = await restoreImage(imageId, admin, supabase);
    const payload: RestoreResponse = {
      image: mapAvailableImage(restored, admin, supabase),
    };
    return jsonOk(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error, 'RESTORE_FAILED');
  }
}
