import { requireEligibleUser } from '@/lib/auth/require-user';
import { assertSameOrigin } from '@/lib/http/csrf';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { assertUuidParam, NO_STORE_HEADERS } from '@/lib/http/route';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { cancelUpload } from '@/lib/uploads/service';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireEligibleUser();
    const { id } = await context.params;
    const imageId = assertUuidParam(id);
    const supabase = createServiceRoleClient();
    await cancelUpload(imageId, user, supabase);
    return jsonOk({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
