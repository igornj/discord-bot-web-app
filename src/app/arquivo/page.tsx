import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { ArchiveClient } from '@/components/ArchivePage';
import { getCurrentEligibleUser, toMeUser } from '@/lib/auth/require-user';
import { listArchive } from '@/lib/archive/service';
import { getStorageStatus } from '@/lib/storage/usage';
import { createServiceRoleClient } from '@/lib/supabase/admin';

export const metadata: Metadata = {
  title: 'Arquivo',
};

export const dynamic = 'force-dynamic';

const INITIAL_PAGE_SIZE = 30;

export default async function ArchivePage() {
  const result = await getCurrentEligibleUser();

  if (result.status === 'unauthenticated') redirect('/login');
  if (result.status === 'not_eligible') redirect('/sem-acesso');
  if (result.status === 'unavailable') redirect('/sem-acesso?motivo=discord');
  if (result.status !== 'ok') redirect('/login');

  const user = result.user;
  if (!user.access.canAccessArchive) notFound();

  const supabase = createServiceRoleClient();
  const [archive, storage] = await Promise.all([
    listArchive({ limit: INITIAL_PAGE_SIZE, supabase }),
    getStorageStatus(supabase),
  ]);

  return (
    <ArchiveClient
      user={toMeUser(user)}
      initialStorage={storage}
      initialData={archive}
    />
  );
}
