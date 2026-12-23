'use client';

import { useState } from 'react';
import styled from 'styled-components';

import { RoleBadge } from '@/components/Header/RoleBadge';
import type { MeUser } from '@/types/api';

const DEFAULT_AVATAR = '/default-avatar.svg';

const Wrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
`;

const Avatar = styled.img`
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  object-fit: cover;
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border-soft);
`;

const Text = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  min-width: 0;
`;

const Name = styled.span`
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;

  @media (max-width: 720px) {
    display: none;
  }
`;

export function UserIdentity({ user }: { user: MeUser }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const remoteUrl = user.avatarUrl || '';
  const avatarSrc = !remoteUrl || failedUrl === remoteUrl ? DEFAULT_AVATAR : remoteUrl;
  const label = `${user.displayName} — ${user.badge}`;

  return (
    <Wrapper aria-label={label} title={label} data-testid="user-identity">
      <Text>
        <Name>{user.displayName}</Name>
        <RoleBadge badge={user.badge} />
      </Text>
      <Avatar
        src={avatarSrc}
        alt={`Foto de perfil de ${user.displayName} no Discord`}
        width={34}
        height={34}
        referrerPolicy="no-referrer"
        onError={() => {
          if (avatarSrc !== DEFAULT_AVATAR) {
            setFailedUrl(remoteUrl);
          }
        }}
      />
    </Wrapper>
  );
}
