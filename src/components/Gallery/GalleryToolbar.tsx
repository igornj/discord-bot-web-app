'use client';

import { FiAlertTriangle, FiArchive, FiCheck, FiDownload, FiImage, FiLoader } from 'react-icons/fi';
import styled from 'styled-components';

import { formatMiB } from '@/lib/format';
import type { StorageSnapshot } from '@/types/api';

const Banner = styled.div<{ $tone: 'warning' | 'full' }>`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 14px;
  margin-bottom: 18px;
  border-radius: 12px;
  border: 1px solid
    ${({ $tone }) =>
      $tone === 'full' ? 'var(--color-danger-border)' : 'var(--color-warning-border)'};
  background: ${({ $tone }) =>
    $tone === 'full' ? 'var(--color-danger-bg)' : 'var(--color-warning-bg)'};
  color: ${({ $tone }) =>
    $tone === 'full' ? 'var(--color-danger-text)' : 'var(--color-warning)'};
  font-size: 13.5px;
  line-height: 1.5;

  svg {
    flex: none;
    margin-top: 2px;
  }

  strong {
    font-weight: 650;
  }
`;

export function StorageNotice({ storage }: { storage: StorageSnapshot }) {
  if (!storage.warning) return null;

  const percent =
    storage.limitBytes > 0 ? Math.round((storage.usedBytes / storage.limitBytes) * 100) : 0;

  if (storage.full) {
    return (
      <Banner $tone="full" role="alert">
        <FiAlertTriangle size={17} aria-hidden="true" />
        <div>
          <strong>Armazenamento cheio — novos uploads estão pausados.</strong> Nenhuma imagem foi
          apagada automaticamente. O administrador pode excluir permanentemente itens no Arquivo
          para liberar espaço.
        </div>
      </Banner>
    );
  }

  return (
    <Banner $tone="warning" role="status">
      <FiAlertTriangle size={17} aria-hidden="true" />
      <div>
        <strong>O armazenamento está em {percent}% do limite.</strong> Foram usados{' '}
        {formatMiB(storage.usedBytes)} de {formatMiB(storage.limitBytes)}. Ainda cabem
        aproximadamente {storage.estimatedRemainingImages.toLocaleString('pt-BR')} imagens pela
        média atual.
      </div>
    </Banner>
  );
}

const Bar = styled.div<{ $active: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  min-height: 46px;
  padding: 8px 12px;
  margin-bottom: 18px;
  border: 1px solid
    ${({ $active }) =>
      $active ? 'var(--color-secondary-border)' : 'var(--color-border-soft)'};
  border-radius: 14px;
  background: ${({ $active }) =>
    $active ? 'var(--color-secondary-soft)' : 'var(--color-surface-translucent)'};
`;

const Group = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;

const Text = styled.span`
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 500;
`;

const PillButton = styled.button<{ $primary?: boolean; $subtle?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 34px;
  padding: 0 13px;
  border-radius: var(--radius-pill);
  border: 1px solid
    ${({ $primary, $subtle }) =>
      $primary ? 'transparent' : $subtle ? 'transparent' : 'var(--color-border)'};
  background: ${({ $primary }) => ($primary ? 'var(--color-accent)' : 'var(--color-surface)')};
  color: ${({ $primary, $subtle }) =>
    $primary
      ? 'var(--color-accent-contrast)'
      : $subtle
        ? 'var(--color-text-secondary)'
        : 'var(--color-text)'};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease, opacity 140ms ease;

  &:hover:not(:disabled) {
    background: ${({ $primary, $subtle }) =>
      $primary
        ? 'var(--color-accent-hover)'
        : $subtle
          ? 'var(--color-hover-tint)'
          : 'var(--color-bg)'};
    color: ${({ $subtle }) => ($subtle ? 'var(--color-text)' : undefined)};
  }

  &:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }
`;

export interface GalleryToolbarProps {
  selectionMode: boolean;
  onToggleSelectionMode: () => void;
  selectedCount: number;
  downloading: boolean;
  onDownloadSelected: () => void;
  onClearSelection: () => void;
}

export function GalleryToolbar({
  selectionMode,
  onToggleSelectionMode,
  selectedCount,
  downloading,
  onDownloadSelected,
  onClearSelection,
}: GalleryToolbarProps) {
  return (
    <Bar $active={selectionMode} data-testid="gallery-toolbar">
      {selectionMode ? (
        <>
          <Group>
            <FiCheck size={16} color="var(--color-secondary-text)" aria-hidden="true" />
            <Text aria-live="polite">
              {selectedCount === 0
                ? 'Selecione imagens para baixar em ZIP'
                : `${selectedCount} ${selectedCount === 1 ? 'imagem selecionada' : 'imagens selecionadas'}`}
            </Text>
            {selectedCount > 0 && (
              <PillButton type="button" $subtle onClick={onClearSelection} disabled={downloading}>
                Limpar seleção
              </PillButton>
            )}
          </Group>
          <Group>
            <PillButton
              type="button"
              $primary
              onClick={onDownloadSelected}
              disabled={selectedCount === 0 || downloading}
            >
              {downloading ? (
                <FiLoader size={15} aria-hidden="true" />
              ) : (
                <FiDownload size={15} aria-hidden="true" />
              )}
              {downloading ? 'Montando ZIP…' : 'Baixar selecionadas'}
            </PillButton>
            <PillButton type="button" onClick={onToggleSelectionMode} disabled={downloading}>
              Concluir seleção
            </PillButton>
          </Group>
        </>
      ) : (
        <>
          <Group>
            <FiImage size={16} color="var(--color-text-tertiary)" aria-hidden="true" />
            <Text>Selecione várias imagens para baixar tudo em um ZIP.</Text>
          </Group>
          <Group>
            <PillButton type="button" onClick={onToggleSelectionMode}>
              Selecionar
            </PillButton>
          </Group>
        </>
      )}
    </Bar>
  );
}

export const ArchiveLinkHint = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--color-text-tertiary);
  font-size: 12.5px;
`;

export function EmptyArchiveIcon() {
  return <FiArchive size={26} aria-hidden="true" />;
}
