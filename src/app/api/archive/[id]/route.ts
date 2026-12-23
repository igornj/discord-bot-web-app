import { requireAdmin } from '@/lib/auth/require-user';
import { purgeArchivedImage } from '@/lib/archive/service';
import { assertSameOrigin } from '@/lib/http/csrf';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { assertUuidParam, NO_STORE_HEADERS } from '@/lib/http/route';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { PurgeResponse } from '@/types/api';

export const dynamic = 'force-dynamic';

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const { id } = await context.params;
    const imageId = assertUuidParam(id);
    const supabase = createServiceRoleClient();
    const result = await purgeArchivedImage(imageId, admin, supabase);
    const payload: PurgeResponse = { ok: true, freedBytes: result.freedBytes };
    return jsonOk(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
