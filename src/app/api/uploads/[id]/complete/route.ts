import { requireEligibleUser } from '@/lib/auth/require-user';
import { assertSameOrigin } from '@/lib/http/csrf';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { assertUuidParam, NO_STORE_HEADERS } from '@/lib/http/route';
import { mapAvailableImage } from '@/lib/gallery/queries';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { completeUpload } from '@/lib/uploads/service';
import type { UploadCompleteResponse } from '@/types/api';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireEligibleUser();
    const { id } = await context.params;
    const imageId = assertUuidParam(id);
    const supabase = createServiceRoleClient();
    const completed = await completeUpload(imageId, user, supabase);
    const payload: UploadCompleteResponse = {
      image: mapAvailableImage(completed, user, supabase),
    };
    return jsonOk(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error, 'PROCESSING_FAILED');
  }
}
