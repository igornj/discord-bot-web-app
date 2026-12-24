import { requireEligibleUser } from '@/lib/auth/require-user';
import { getServerEnv } from '@/lib/env';
import { AppError, errorResponse } from '@/lib/http/errors';
import { buildContentDisposition } from '@/lib/http/content-disposition';
import { assertUuidParam } from '@/lib/http/route';
import { getBuckets } from '@/lib/storage/buckets';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { ImageRow } from '@/lib/supabase/database.types';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireEligibleUser();

    const { id } = await context.params;
    const imageId = assertUuidParam(id);
    const supabase = createServiceRoleClient();
    const buckets = getBuckets(getServerEnv());

    const { data, error } = await supabase
      .from('images')
      .select('*')
      .eq('id', imageId)
      .eq('status', 'available')
      .maybeSingle();

    if (error) {
      throw new AppError('PROCESSING_FAILED', undefined, { cause: error });
    }
    if (!data) {
      throw new AppError('NOT_FOUND');
    }

    const image = data as ImageRow;
    if (!image.storage_path) {
      throw new AppError('NOT_FOUND');
    }

    const { data: blob, error: downloadError } = await supabase.storage
      .from(buckets.originals)
      .download(image.storage_path);

    if (downloadError || !blob) {
      throw new AppError('PROCESSING_FAILED', 'Não foi possível baixar a imagem.', {
        cause: downloadError,
      });
    }

    const bytes = new Uint8Array(await blob.arrayBuffer());
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': image.mime_type,
        'Content-Length': String(bytes.byteLength),
        'Content-Disposition': buildContentDisposition(image.title),
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
