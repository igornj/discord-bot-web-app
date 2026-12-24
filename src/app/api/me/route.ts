import { errorResponse, jsonOk } from '@/lib/http/errors';
import { NO_STORE_HEADERS } from '@/lib/http/route';
import { requireEligibleUser, toMeUser } from '@/lib/auth/require-user';
import { getStorageStatus } from '@/lib/storage/usage';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { MeResponse } from '@/types/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireEligibleUser();
    const supabase = createServiceRoleClient();
    const storage = await getStorageStatus(supabase);

    const payload: MeResponse = {
      user: toMeUser(user),
      storage,
    };

    return jsonOk(payload, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return errorResponse(error);
  }
}