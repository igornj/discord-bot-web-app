import { getServerEnv } from '@/lib/env';

export interface DiscordMember {
  discordId: string;
  displayName: string;
  avatarUrl: string;
  roles: string[];
}

export class DiscordUnavailableError extends Error {
  constructor(message = 'Discord indisponível', options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DiscordUnavailableError';
  }
}

interface DiscordMemberResponse {
  nick?: string | null;
  avatar?: string | null;
  roles?: string[];
  user?: {
    id: string;
    username: string;
    global_name?: string | null;
    avatar?: string | null;
  };
}

export function buildDiscordAvatarUrl(
  discordId: string,
  guildId: string,
  memberAvatar?: string | null,
  userAvatar?: string | null,
): string {
  if (memberAvatar) {
    return `https://cdn.discordapp.com/guilds/${guildId}/users/${discordId}/avatars/${memberAvatar}.png?size=128`;
  }
  if (userAvatar) {
    return `https://cdn.discordapp.com/avatars/${discordId}/${userAvatar}.png?size=128`;
  }
  let index = 0;
  try {
    index = Number((BigInt(discordId) >> 22n) % 6n);
  } catch {
    index = 0;
  }
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

export function extractDiscordId(user: {
  identities?: Array<{
    provider?: string;
    identity_data?: Record<string, unknown> | null;
  }> | null;
}): string | null {
  const identity = user.identities?.find((item) => item.provider === 'discord');
  if (!identity?.identity_data) return null;
  const raw = identity.identity_data.provider_id ?? identity.identity_data.sub;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  return raw;
}

/**
 * Consulta o membro no servidor configurado usando o bot token.
 * Retorna null quando o usuário não é membro do servidor (404).
 * Lança DiscordUnavailableError quando o Discord não pode ser validado.
 */
export async function getDiscordMember(
  discordId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<DiscordMember | null> {
  const env = getServerEnv();
  const url = `https://discord.com/api/v10/guilds/${env.DISCORD_GUILD_ID}/members/${discordId}`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    throw new DiscordUnavailableError('Falha ao consultar o Discord', { cause: error });
  }

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new DiscordUnavailableError(`Discord respondeu HTTP ${response.status}`);
  }

  let payload: DiscordMemberResponse;
  try {
    payload = (await response.json()) as DiscordMemberResponse;
  } catch (error) {
    throw new DiscordUnavailableError('Resposta inválida do Discord', { cause: error });
  }

  if (!payload.user?.id) {
    throw new DiscordUnavailableError('Resposta do Discord sem usuário');
  }

  const displayName =
    payload.nick?.trim() || payload.user.global_name?.trim() || payload.user.username;

  return {
    discordId: payload.user.id,
    displayName,
    avatarUrl: buildDiscordAvatarUrl(
      payload.user.id,
      env.DISCORD_GUILD_ID,
      payload.avatar,
      payload.user.avatar,
    ),
    roles: Array.isArray(payload.roles) ? payload.roles : [],
  };
}
