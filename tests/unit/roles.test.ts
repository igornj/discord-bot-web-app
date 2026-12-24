import { describe, expect, it } from 'vitest';

import { resolveAccess, resolveBadge, type RoleConfig } from '@/lib/discord/roles';

const config: RoleConfig = { memberRoleId: 'clutch', adminRoleId: 'jorge' };

describe('resolveAccess', () => {
  it('Jorge sozinho → admin com todos os poderes', () => {
    expect(resolveAccess(['jorge'], config)).toEqual({
      role: 'admin',
      badge: 'Jorge',
      canDeleteAny: true,
      canAccessArchive: true,
    });
  });

  it('UpperClutch sozinho → member com exclusão apenas do que é próprio', () => {
    expect(resolveAccess(['clutch'], config)).toEqual({
      role: 'member',
      badge: 'UpperClutch',
      canDeleteAny: false,
      canAccessArchive: false,
    });
  });

  it('ambos os cargos → Jorge tem precedência', () => {
    expect(resolveAccess(['clutch', 'jorge'], config)).toEqual({
      role: 'admin',
      badge: 'Jorge',
      canDeleteAny: true,
      canAccessArchive: true,
    });
    expect(resolveAccess(['jorge', 'clutch', 'outro'], config)?.badge).toBe('Jorge');
  });

  it('nenhum cargo, cargos desconhecidos ou lista vazia → sem acesso', () => {
    expect(resolveAccess([], config)).toBeNull();
    expect(resolveAccess(['outro', '123'], config)).toBeNull();
  });
});

describe('resolveBadge', () => {
  it('retorna badge único ou null', () => {
    expect(resolveBadge(['clutch'], config)).toBe('UpperClutch');
    expect(resolveBadge(['jorge'], config)).toBe('Jorge');
    expect(resolveBadge(['clutch', 'jorge'], config)).toBe('Jorge');
    expect(resolveBadge([], config)).toBeNull();
  });
});
