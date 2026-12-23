import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { GalleryClient } from '@/components/Gallery/GalleryClient';
import { getCurrentEligibleUser, toMeUser } from '@/lib/auth/require-user';
import { listAvailableImages } from '@/lib/gallery/queries';
import { getStorageStatus } from '@/lib/storage/usage';
import { createServiceRoleClient } from '@/lib/supabase/admin';

export const metadata: Metadata = {
  title: 'Galeria',
};

export const dynamic = 'force-dynamic';

const INITIAL_PAGE_SIZE = 30;

export default async function HomePage() {
  const result = await getCurrentEligibleUser();

  if (result.status === 'unauthenticated') redirect('/login');
  if (result.status === 'not_eligible') redirect('/sem-acesso');
  if (result.status === 'unavailable') redirect('/sem-acesso?motivo=discord');
  if (result.status !== 'ok') redirect('/login');

  const user = result.user;
  const supabase = createServiceRoleClient();
  const [gallery, storage] = await Promise.all([
    listAvailableImages({ user, limit: INITIAL_PAGE_SIZE, supabase }),
    getStorageStatus(supabase),
  ]);

  return (
    <GalleryClient
      user={toMeUser(user)}
      initialStorage={storage}
      initialImages={gallery.items}
      initialNextCursor={gallery.nextCursor}
    />
  );
}
