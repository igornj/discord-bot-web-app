export type AccessRole = 'member' | 'admin';
export type RoleBadge = 'UpperClutch' | 'Jorge';

export interface RoleConfig {
  memberRoleId: string;
  adminRoleId: string;
}

export interface Access {
  role: AccessRole;
  badge: RoleBadge;
  canDeleteAny: boolean;
  canAccessArchive: boolean;
}

/**
 * Jorge tem precedência sobre UpperClutch.
 * - tem Jorge (com ou sem UpperClutch) → admin / badge Jorge;
 * - tem apenas UpperClutch → member / badge UpperClutch;
 * - nenhum dos dois → sem acesso.
 */
export function resolveAccess(roles: readonly string[], config: RoleConfig): Access | null {
  const hasAdmin = roles.includes(config.adminRoleId);
  if (hasAdmin) {
    return {
      role: 'admin',
      badge: 'Jorge',
      canDeleteAny: true,
      canAccessArchive: true,
    };
  }

  const hasMember = roles.includes(config.memberRoleId);
  if (hasMember) {
    return {
      role: 'member',
      badge: 'UpperClutch',
      canDeleteAny: false,
      canAccessArchive: false,
    };
  }

  return null;
}

/** Se tiver os dois cargos, exibe apenas Jorge. */
export function resolveBadge(roles: readonly string[], config: RoleConfig): RoleBadge | null {
  const access = resolveAccess(roles, config);
  return access ? access.badge : null;
}
