import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  buildDiscordAvatarUrl,
  DiscordUnavailableError,
  extractDiscordId,
  getDiscordMember,
} from '@/lib/discord/member';
import { resetEnvCacheForTests } from '@/lib/env';

import { validServerEnv } from '../helpers';

describe('buildDiscordAvatarUrl', () => {
  it('prioriza avatar do membro no servidor', () => {
    expect(buildDiscordAvatarUrl('123', '999', 'memberhash', 'userhash')).toBe(
      'https://cdn.discordapp.com/guilds/999/users/123/avatars/memberhash.png?size=128',
    );
  });

  it('usa avatar global do usuário quando não há avatar de membro', () => {
    expect(buildDiscordAvatarUrl('123', '999', null, 'userhash')).toBe(
      'https://cdn.discordapp.com/avatars/123/userhash.png?size=128',
    );
  });

  it('usa avatar padrão determinístico quando não há nenhum avatar', () => {
    expect(buildDiscordAvatarUrl('123', '999', null, null)).toMatch(
      /^https:\/\/cdn\.discordapp\.com\/embed\/avatars\/[0-5]\.png$/,
    );
    expect(buildDiscordAvatarUrl('invalido', '999', null, null)).toBe(
      'https://cdn.discordapp.com/embed/avatars/0.png',
    );
  });
});

describe('extractDiscordId', () => {
  it('extrai provider_id ou sub de identidade discord', () => {
    expect(
      extractDiscordId({
        identities: [{ provider: 'discord', identity_data: { provider_id: '123456' } }],
      }),
    ).toBe('123456');
    expect(
      extractDiscordId({ identities: [{ provider: 'discord', identity_data: { sub: '789' } }] }),
    ).toBe('789');
  });

  it('ignora outros provedores e ids inválidos', () => {
    expect(
      extractDiscordId({
        identities: [{ provider: 'google', identity_data: { provider_id: '123' } }],
      }),
    ).toBeNull();
    expect(
      extractDiscordId({
        identities: [{ provider: 'discord', identity_data: { provider_id: 'abc' } }],
      }),
    ).toBeNull();
    expect(extractDiscordId({ identities: [] })).toBeNull();
    expect(extractDiscordId({})).toBeNull();
  });
});

describe('getDiscordMember', () => {
  beforeEach(() => {
    Object.assign(process.env, validServerEnv());
    resetEnvCacheForTests();
  });

  afterEach(() => {
    resetEnvCacheForTests();
  });

  it('retorna null quando usuário não é membro do servidor (404)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
    await expect(getDiscordMember('123', fetchImpl as unknown as typeof fetch)).resolves.toBeNull();
  });

  it('lança DiscordUnavailableError em erro HTTP, rede ou resposta inválida', async () => {
    const errorFetch = vi
      .fn()
      .mockResolvedValue(new Response('erro', { status: 500 })) as unknown as typeof fetch;
    await expect(getDiscordMember('123', errorFetch)).rejects.toBeInstanceOf(
      DiscordUnavailableError,
    );

    const networkFetch = vi.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    await expect(getDiscordMember('123', networkFetch)).rejects.toBeInstanceOf(
      DiscordUnavailableError,
    );

    const badJson = vi
      .fn()
      .mockResolvedValue(new Response('nao-json', { status: 200 })) as unknown as typeof fetch;
    await expect(getDiscordMember('123', badJson)).rejects.toBeInstanceOf(DiscordUnavailableError);

    const noUser = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ roles: [] }), { status: 200 })) as unknown as typeof fetch;
    await expect(getDiscordMember('123', noUser)).rejects.toBeInstanceOf(DiscordUnavailableError);
  });

  it('mapeia nick, global_name, username, avatar e cargos', async () => {
    const payload = {
      nick: 'Apelido',
      avatar: 'guildhash',
      roles: ['r1', 'r2'],
      user: { id: '123', username: 'usuario', global_name: 'Global', avatar: 'userhash' },
    };
    const fetchImpl = vi.fn().mockImplementation(async () => new Response(JSON.stringify(payload), { status: 200 }));

    const member = await getDiscordMember('123', fetchImpl as unknown as typeof fetch);
    expect(member).toEqual({
      discordId: '123',
      displayName: 'Apelido',
      avatarUrl: 'https://cdn.discordapp.com/guilds/guild-1/users/123/avatars/guildhash.png?size=128',
      roles: ['r1', 'r2'],
    });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/guilds/guild-1/members/123');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bot bot-token');

    const noNick = {
      nick: null,
      roles: undefined,
      user: { id: '123', username: 'usuario', global_name: '  Global  ', avatar: null },
    };
    fetchImpl.mockResolvedValueOnce(new Response(JSON.stringify(noNick), { status: 200 }));
    const fallback = await getDiscordMember('123', fetchImpl as unknown as typeof fetch);
    expect(fallback?.displayName).toBe('Global');
    expect(fallback?.roles).toEqual([]);

    const onlyUsername = {
      user: { id: '123', username: 'usuario', global_name: null },
    };
    fetchImpl.mockResolvedValueOnce(new Response(JSON.stringify(onlyUsername), { status: 200 }));
    const username = await getDiscordMember('123', fetchImpl as unknown as typeof fetch);
    expect(username?.displayName).toBe('usuario');
    expect(username?.avatarUrl).toMatch(/\/embed\/avatars\/[0-5]\.png$/);
  });
});
