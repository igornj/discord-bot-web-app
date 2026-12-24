import { errorResponse, jsonOk } from '@/lib/http/errors';
import { assertSameOrigin } from '@/lib/http/csrf';
import { NO_STORE_HEADERS } from '@/lib/http/route';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
    return jsonOk({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}
