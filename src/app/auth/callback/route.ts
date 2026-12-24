import { NextResponse, type NextRequest } from 'next/server';

import { getCurrentEligibleUser } from '@/lib/auth/require-user';
import { createServerSupabaseClient } from '@/lib/supabase/server';

function safeNextPath(raw: string | null): string {
  if (!raw) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  if (raw.startsWith('/login') || raw.startsWith('/auth')) return '/';
  return raw;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const next = safeNextPath(url.searchParams.get('next'));
  const oauthError = url.searchParams.get('error');

  if (oauthError) {
    return NextResponse.redirect(new URL('/login?error=oauth', url.origin));
  }

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=callback', url.origin));
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error('[auth/callback] falha ao trocar código:', error.message);
    return NextResponse.redirect(new URL('/login?error=callback', url.origin));
  }

  const result = await getCurrentEligibleUser();
  if (result.status === 'ok') {
    return NextResponse.redirect(new URL(next, url.origin));
  }
  if (result.status === 'unavailable') {
    return NextResponse.redirect(new URL('/sem-acesso?motivo=discord', url.origin));
  }
  if (result.status === 'not_eligible') {
    return NextResponse.redirect(new URL('/sem-acesso', url.origin));
  }

  return NextResponse.redirect(new URL('/login?error=session', url.origin));
}
