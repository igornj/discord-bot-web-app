import { requireEligibleUser } from '@/lib/auth/require-user';
import { archiveImage } from '@/lib/archive/service';
import { assertSameOrigin } from '@/lib/http/csrf';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { assertUuidParam, NO_STORE_HEADERS } from '@/lib/http/route';

export const dynamic = 'force-dynamic';

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireEligibleUser();
    const { id } = await context.params;
    const imageId = assertUuidParam(id);
    await archiveImage(imageId, user);
    return jsonOk({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
