'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FiArchive, FiLogOut, FiUploadCloud } from 'react-icons/fi';
import { toast } from 'react-toastify';
import styled from 'styled-components';

import { UserIdentity } from '@/components/Header/UserIdentity';
import { ThemeToggle } from '@/components/ThemeToggle';
import { apiFetch, getErrorMessage } from '@/lib/http/client';
import { formatMiB } from '@/lib/format';
import type { MeUser, StorageSnapshot } from '@/types/api';

const HeaderBar = styled.header`
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--color-header-bg);
  backdrop-filter: saturate(180%) blur(20px);
  border-bottom: 1px solid var(--color-border-soft);
`;

const Inner = styled.div`
  max-width: 1320px;
  margin: 0 auto;
  padding: 12px 24px;
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 64px;

  @media (max-width: 720px) {
    padding: 10px 14px;
    gap: 10px;
  }
`;

const Brand = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 9px;
  flex: none;
  margin-right: auto;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-text);
`;

const BrandMark = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -0.03em;

  @media (max-width: 480px) {
    width: 26px;
    height: 26px;
  }
`;

const BrandText = styled.span`
  @media (max-width: 480px) {
    display: none;
  }
`;

const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
`;

const StoragePill = styled.div<{ $state: 'normal' | 'warning' | 'full' }>`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 122px;
  padding: 5px 10px;
  border-radius: 10px;
  border: 1px solid
    ${({ $state }) =>
      $state === 'full'
        ? 'var(--color-danger-border)'
        : $state === 'warning'
          ? 'var(--color-warning-border)'
          : 'var(--color-border-soft)'};
  background: ${({ $state }) =>
    $state === 'full'
      ? 'var(--color-danger-bg)'
      : $state === 'warning'
        ? 'var(--color-warning-bg)'
        : 'var(--color-surface-translucent)'};
  color: ${({ $state }) =>
    $state === 'full'
      ? 'var(--color-danger-text)'
      : $state === 'warning'
        ? 'var(--color-warning)'
        : 'var(--color-text-secondary)'};
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;

  @media (max-width: 900px) {
    display: none;
  }
`;

const StorageTrack = styled.span`
  height: 3px;
  border-radius: 999px;
  background: var(--color-pressed-tint);
  overflow: hidden;
`;

const StorageFill = styled.span<{ $percent: number; $state: 'normal' | 'warning' | 'full' }>`
  display: block;
  height: 100%;
  width: ${({ $percent }) => `${Math.min(100, Math.max(0, $percent))}%`};
  border-radius: inherit;
  background: ${({ $state }) =>
    $state === 'full'
      ? 'var(--color-danger)'
      : $state === 'warning'
        ? 'var(--color-warning)'
        : 'var(--color-text)'};
`;

const GhostLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-pill);
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-secondary);
  transition: background 140ms ease, color 140ms ease;

  &:hover {
    background: var(--color-hover-tint);
    color: var(--color-text);
  }

  @media (max-width: 720px) {
    padding: 0 9px;

    span {
      display: none;
    }
  }
`;

const UploadButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 15px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background 140ms ease, opacity 140ms ease;

  &:hover:not(:disabled) {
    background: var(--color-accent-hover);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  @media (max-width: 560px) {
    padding: 0 12px;

    span {
      display: none;
    }
  }
`;

const IconButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;

  &:hover:not(:disabled) {
    background: var(--color-hover-tint);
    color: var(--color-text);
  }

  &:disabled {
    opacity: 0.5;
    cursor: wait;
  }
`;

const Divider = styled.span`
  width: 1px;
  height: 24px;
  background: var(--color-border-soft);

  @media (max-width: 560px) {
    display: none;
  }
`;

interface AppHeaderProps {
  user: MeUser;
  storage: StorageSnapshot;
  onUploadClick?: () => void;
  showUpload?: boolean;
}

export function AppHeader({ user, storage, onUploadClick, showUpload = true }: AppHeaderProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const storageState = storage.full ? 'full' : storage.warning ? 'warning' : 'normal';
  const percent = storage.limitBytes > 0 ? (storage.usedBytes / storage.limitBytes) * 100 : 0;

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await apiFetch('/api/auth/signout', { method: 'POST' });
      router.replace('/login');
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setSigningOut(false);
    }
  }

  return (
    <HeaderBar>
      <Inner>
        <Brand href="/" aria-label="Upper Moments — ir para a galeria">
          <BrandMark aria-hidden="true">UM</BrandMark>
          <BrandText>Upper Moments</BrandText>
        </Brand>

        <Controls>
          {showUpload && onUploadClick && (
            <UploadButton
              type="button"
              onClick={onUploadClick}
              disabled={storage.full}
              title={storage.full ? 'Armazenamento cheio: uploads pausados' : 'Enviar imagens'}
            >
              <FiUploadCloud size={16} aria-hidden="true" />
              <span>Enviar imagens</span>
            </UploadButton>
          )}

          {user.permissions.canAccessArchive && (
            <GhostLink href="/arquivo" title="Abrir arquivo de imagens excluídas">
              <FiArchive size={16} aria-hidden="true" />
              <span>Arquivo</span>
            </GhostLink>
          )}

          <StoragePill
            $state={storageState}
            role="status"
            aria-label={`Armazenamento: ${formatMiB(storage.usedBytes)} de ${formatMiB(storage.limitBytes)} usados. ${
              storage.full
                ? 'Cheio, uploads pausados.'
                : `Restam aproximadamente ${storage.estimatedRemainingImages} imagens pela média atual.`
            }`}
            title={
              storage.full
                ? 'Armazenamento cheio: novos uploads estão pausados.'
                : `Aproximadamente ${storage.estimatedRemainingImages} imagens restantes pela média de ${formatMiB(storage.averageImageBytes)}.`
            }
          >
            <span>
              {formatMiB(storage.usedBytes)} / {formatMiB(storage.limitBytes)}
            </span>
            <StorageTrack aria-hidden="true">
              <StorageFill $percent={percent} $state={storageState} />
            </StorageTrack>
          </StoragePill>

          <ThemeToggle />

          <UserIdentity user={user} />

          <Divider aria-hidden="true" />

          <IconButton
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sair da conta"
            title="Sair"
          >
            <FiLogOut size={17} aria-hidden="true" />
          </IconButton>
        </Controls>
      </Inner>
    </HeaderBar>
  );
}
