import { z } from 'zod';

import { requireEligibleUser } from '@/lib/auth/require-user';
import { runLazyCleanup } from '@/lib/cleanup/service';
import { assertSameOrigin } from '@/lib/http/csrf';
import { errorResponse, jsonOk } from '@/lib/http/errors';
import { NO_STORE_HEADERS, parseJsonBody } from '@/lib/http/route';
import { reserveUpload } from '@/lib/uploads/service';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { UploadReserveResponse } from '@/types/api';

export const dynamic = 'force-dynamic';

const reserveSchema = z.object({
  fileName: z.string().trim().min(1).max(500),
  mimeType: z.string().trim().min(1).max(100),
  sizeBytes: z.number().int().positive(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireEligibleUser();
    const body = await parseJsonBody(request, reserveSchema);
    const supabase = createServiceRoleClient();

    // Limpeza preguiçosa antes de reservar; falhas aqui não bloqueiam o upload.
    try {
      await runLazyCleanup(supabase);
    } catch (cleanupError) {
      console.error('[uploads] limpeza preguiçosa falhou:', cleanupError);
    }

    const reserved = await reserveUpload(
      {
        user,
        fileName: body.fileName,
        mimeType: body.mimeType,
        sizeBytes: body.sizeBytes,
      },
      supabase,
    );

    const payload: UploadReserveResponse = {
      image: {
        id: reserved.image.id,
        title: reserved.image.title,
        status: reserved.image.status,
      },
      upload: reserved.upload,
    };

    return jsonOk(payload, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
