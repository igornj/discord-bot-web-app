import 'server-only';

import { getServerEnv } from '@/lib/env';
import {
  DiscordUnavailableError,
  extractDiscordId,
  getDiscordMember,
  type DiscordMember,
} from '@/lib/discord/member';
import { resolveAccess, type Access } from '@/lib/discord/roles';
import { AppError } from '@/lib/http/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { MeUser } from '@/types/api';

export interface EligibleUser {
  authId: string;
  discordId: string;
  displayName: string;
  avatarUrl: string;
  roles: string[];
  access: Access;
}

export type CurrentUserResult =
  | { status: 'ok'; user: EligibleUser }
  | { status: 'unauthenticated' }
  | { status: 'not_eligible' }
  | { status: 'unavailable' };

function rolesConfig() {
  const env = getServerEnv();
  return {
    memberRoleId: env.DISCORD_MEMBER_ROLE_ID,
    adminRoleId: env.DISCORD_ADMIN_ROLE_ID,
  };
}

/**
 * Revalida sessão + vínculo Discord + membro/cargos no servidor a cada chamada.
 * Não usa cache permissivo: mudanças de cargo valem na próxima requisição.
 */
export async function getCurrentEligibleUser(): Promise<CurrentUserResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { status: 'unauthenticated' };
  }

  const discordId = extractDiscordId(user);
  if (!discordId) {
    return { status: 'not_eligible' };
  }

  let member: DiscordMember | null;
  try {
    member = await getDiscordMember(discordId);
  } catch (error) {
    if (error instanceof DiscordUnavailableError) {
      return { status: 'unavailable' };
    }
    throw error;
  }

  if (!member) {
    return { status: 'not_eligible' };
  }

  const access = resolveAccess(member.roles, rolesConfig());
  if (!access) {
    return { status: 'not_eligible' };
  }

  return {
    status: 'ok',
    user: {
      authId: user.id,
      discordId: member.discordId,
      displayName: member.displayName,
      avatarUrl: member.avatarUrl,
      roles: member.roles,
      access,
    },
  };
}

export async function requireEligibleUser(): Promise<EligibleUser> {
  const result = await getCurrentEligibleUser();

  switch (result.status) {
    case 'ok':
      return result.user;
    case 'unauthenticated':
      throw new AppError('UNAUTHENTICATED');
    case 'not_eligible':
      throw new AppError('NOT_ELIGIBLE');
    case 'unavailable':
      throw new AppError('DISCORD_UNAVAILABLE');
  }
}

export async function requireAdmin(): Promise<EligibleUser> {
  const user = await requireEligibleUser();
  if (user.access.role !== 'admin') {
    throw new AppError('FORBIDDEN', 'Apenas administradores podem acessar o arquivo.');
  }
  return user;
}

/** Converte o usuário elegível no DTO público usado pelo cabeçalho e pelas APIs. */
export function toMeUser(user: EligibleUser): MeUser {
  return {
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    role: user.access.role,
    badge: user.access.badge,
    permissions: {
      canDeleteAny: user.access.canDeleteAny,
      canAccessArchive: user.access.canAccessArchive,
    },
  };
}
