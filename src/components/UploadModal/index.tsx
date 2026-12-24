'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  FiAlertCircle,
  FiCheckCircle,
  FiFilePlus,
  FiRefreshCw,
  FiTrash2,
  FiUploadCloud,
} from 'react-icons/fi';
import styled, { css, keyframes } from 'styled-components';

import { Modal } from '@/components/Modal';
import { formatBytes, formatMiB } from '@/lib/format';
import { apiFetch, getErrorMessage } from '@/lib/http/client';
import {
  ACCEPTED_FILE_ACCEPT,
  validateClientFile,
  type ClientImageMime,
} from '@/lib/images/client-validation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import type {
  StorageSnapshot,
  UploadCompleteResponse,
  UploadReserveResponse,
} from '@/types/api';
import type { GalleryImage } from '@/types/api';

type QueueStatus = 'queued' | 'uploading' | 'processing' | 'done' | 'error';

interface QueueItem {
  id: string;
  file: File;
  name: string;
  sizeBytes: number;
  mimeType: ClientImageMime | null;
  status: QueueStatus;
  error?: string;
  imageTitle?: string;
}

const stripeMove = keyframes`
  from { background-position: 0 0; }
  to { background-position: 28px 0; }
`;

const Intro = styled.p`
  color: var(--color-text-secondary);
  font-size: 13.5px;
  line-height: 1.55;
  margin-bottom: 14px;
`;

const Notice = styled.div<{ $tone: 'warning' | 'full' }>`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid
    ${({ $tone }) =>
      $tone === 'full' ? 'var(--color-danger-border)' : 'var(--color-warning-border)'};
  background: ${({ $tone }) =>
    $tone === 'full' ? 'var(--color-danger-bg)' : 'var(--color-warning-bg)'};
  color: ${({ $tone }) =>
    $tone === 'full' ? 'var(--color-danger-text)' : 'var(--color-warning)'};
  font-size: 13px;
  line-height: 1.45;

  svg {
    flex: none;
    margin-top: 2px;
  }
`;

const DropZone = styled.label<{ $dragging: boolean; $disabled: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px 18px;
  border-radius: 16px;
  border: 1.5px dashed
    ${({ $dragging, $disabled }) =>
      $disabled
        ? 'var(--color-border)'
        : $dragging
          ? 'var(--color-secondary-border)'
          : 'var(--color-border)'};
  background: ${({ $dragging, $disabled }) =>
    $disabled
      ? 'var(--color-bg)'
      : $dragging
        ? 'var(--color-secondary-soft)'
        : 'var(--color-bg)'};
  color: ${({ $disabled }) => ($disabled ? 'var(--color-text-tertiary)' : 'var(--color-text)')};
  text-align: center;
  cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'pointer')};
  transition: border-color 140ms ease, background 140ms ease;
`;

const DropIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-text);
  box-shadow: var(--shadow-sm);
`;

const DropTitle = styled.span`
  font-size: 14px;
  font-weight: 650;
`;

const DropHint = styled.span`
  color: var(--color-text-tertiary);
  font-size: 12px;
  line-height: 1.45;
`;

const VisuallyHiddenInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;

const QueueHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 18px 0 8px;
  color: var(--color-text-secondary);
  font-size: 12.5px;
  font-weight: 600;
`;

const QueueList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 310px;
  overflow-y: auto;
`;

const QueueRow = styled.li`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--color-border-soft);
  background: var(--color-surface);
`;

const FileBadge = styled.span<{ $error: boolean }>`
  flex: none;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  background: ${({ $error }) =>
    $error ? 'var(--color-danger-bg)' : 'var(--color-surface-muted)'};
  color: ${({ $error }) => ($error ? 'var(--color-danger-text)' : 'var(--color-text-secondary)')};
`;

const ItemBody = styled.div`
  flex: 1;
  min-width: 0;
`;

const ItemTop = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
`;

const ItemName = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
`;

const ItemSize = styled.span`
  flex: none;
  color: var(--color-text-tertiary);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
`;

const StatusLine = styled.div<{ $tone: 'muted' | 'ok' | 'error' | 'active' }>`
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 3px;
  color: ${({ $tone }) =>
    $tone === 'error'
      ? 'var(--color-danger-text)'
      : $tone === 'ok'
        ? 'var(--color-success)'
        : $tone === 'active'
          ? 'var(--color-text-secondary)'
          : 'var(--color-text-tertiary)'};
  font-size: 12px;
  line-height: 1.4;
  overflow-wrap: anywhere;
`;

const ProgressTrack = styled.div`
  height: 4px;
  margin-top: 7px;
  border-radius: 999px;
  background: var(--color-pressed-tint);
  overflow: hidden;
`;

const ProgressFill = styled.div<{ $status: QueueStatus }>`
  height: 100%;
  border-radius: inherit;
  width: ${({ $status }) =>
    $status === 'done' || $status === 'error'
      ? '100%'
      : $status === 'processing'
        ? '82%'
        : $status === 'uploading'
          ? '45%'
          : '0%'};
  background-color: ${({ $status }) =>
    $status === 'error'
      ? 'var(--color-danger)'
      : $status === 'done'
        ? 'var(--color-success)'
        : 'var(--color-secondary)'};
  background-image: ${({ $status }) =>
    $status === 'uploading' || $status === 'processing'
      ? 'linear-gradient(45deg, rgba(255,255,255,0.28) 25%, transparent 25%, transparent 50%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0.28) 75%, transparent 75%, transparent)'
      : 'none'};
  background-size: 28px 28px;
  animation: ${({ $status }) =>
    $status === 'uploading' || $status === 'processing'
      ? css`
          ${stripeMove} 0.7s linear infinite
        `
      : 'none'};
  transition: width 220ms ease;
`;

const RowActions = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
`;

const TinyButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-tertiary);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;

  &:hover:not(:disabled) {
    background: var(--color-surface-muted);
    color: var(--color-text);
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
`;

const Footer = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 16px;
  flex-wrap: wrap;
`;

const FooterHint = styled.span`
  color: var(--color-text-tertiary);
  font-size: 12px;
`;

const DoneButton = styled.button`
  min-height: 38px;
  padding: 0 20px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 13.5px;
  font-weight: 650;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--color-accent-hover);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

function newLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function statusLabel(item: QueueItem): { text: string; tone: 'muted' | 'ok' | 'error' | 'active' } {
  switch (item.status) {
    case 'queued':
      return { text: 'Na fila', tone: 'muted' };
    case 'uploading':
      return { text: 'Enviando para o armazenamento temporário…', tone: 'active' };
    case 'processing':
      return { text: 'Validando imagem e gerando miniatura…', tone: 'active' };
    case 'done':
      return { text: item.imageTitle ? `Publicada como “${item.imageTitle}”` : 'Concluído', tone: 'ok' };
    case 'error':
      return { text: item.error ?? 'Falha no upload.', tone: 'error' };
  }
}

export interface UploadModalProps {
  open: boolean;
  storage: StorageSnapshot;
  onClose: () => void;
  onUploaded: (image: GalleryImage) => void;
  onStorageRefresh: () => void;
}

export function UploadModal({
  open,
  storage,
  onClose,
  onUploaded,
  onStorageRefresh,
}: UploadModalProps) {
  const inputId = useId();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [runTick, setRunTick] = useState(0);
  const runningRef = useRef(false);
  const onUploadedRef = useRef(onUploaded);
  const onStorageRefreshRef = useRef(onStorageRefresh);

  useEffect(() => {
    onUploadedRef.current = onUploaded;
    onStorageRefreshRef.current = onStorageRefresh;
  }, [onUploaded, onStorageRefresh]);

  const busy = useMemo(
    () => items.some((item) => ['queued', 'uploading', 'processing'].includes(item.status)),
    [items],
  );
  const counts = useMemo(() => {
    const done = items.filter((item) => item.status === 'done').length;
    const failed = items.filter((item) => item.status === 'error').length;
    return { done, failed, total: items.length };
  }, [items]);

  const updateItem = useCallback((id: string, patch: Partial<QueueItem>) => {
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }, []);

  const addFiles = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const nextItems: QueueItem[] = files.map((file) => {
        const validation = validateClientFile(file);
        return {
          id: newLocalId(),
          file,
          name: file.name,
          sizeBytes: file.size,
          mimeType: validation.ok ? validation.mimeType : null,
          status: validation.ok && !storage.full ? 'queued' : 'error',
          error: validation.ok
            ? storage.full
              ? 'O armazenamento está cheio. Novos uploads estão pausados.'
              : undefined
            : validation.error,
        };
      });

      setItems((previous) => [...previous, ...nextItems]);
    },
    [storage.full],
  );

  // Processa a fila sequencialmente: um arquivo por vez.
  useEffect(() => {
    if (runningRef.current) return;
    const next = items.find((item) => item.status === 'queued');
    if (!next || !next.mimeType) return;

    runningRef.current = true;
    const item = next;

    async function processItem() {
      updateItem(item.id, { status: 'uploading', error: undefined });
      let reserved: UploadReserveResponse | null = null;

      try {
        reserved = await apiFetch<UploadReserveResponse>('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({
            fileName: item.name,
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
          }),
        });

        const supabase = createBrowserSupabaseClient();
        const { error: storageError } = await supabase.storage
          .from(reserved.upload.bucket)
          .uploadToSignedUrl(reserved.upload.path, reserved.upload.token, item.file, {
            contentType: item.mimeType ?? undefined,
          });

        if (storageError) {
          await apiFetch(`/api/uploads/${reserved.image.id}/cancel`, { method: 'POST' }).catch(
            () => undefined,
          );
          throw new Error(
            'Não foi possível enviar o arquivo para o armazenamento. Tente novamente.',
          );
        }

        updateItem(item.id, { status: 'processing' });
        const completed = await apiFetch<UploadCompleteResponse>(
          `/api/uploads/${reserved.image.id}/complete`,
          { method: 'POST' },
        );
        updateItem(item.id, { status: 'done', imageTitle: completed.image.title });
        onUploadedRef.current(completed.image);
      } catch (error) {
        updateItem(item.id, { status: 'error', error: getErrorMessage(error) });
      } finally {
        onStorageRefreshRef.current();
        runningRef.current = false;
        setRunTick((tick) => tick + 1);
      }
    }

    void processItem();
  }, [items, runTick, updateItem]);

  function handleClose() {
    if (busy) return;
    onClose();
    setDragging(false);
    setItems((previous) => (previous.some((item) => ['done', 'error'].includes(item.status)) ? [] : previous));
  }

  function handleDrop(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer?.files?.length) {
      addFiles(event.dataTransfer.files);
    }
  }

  function retryItem(id: string) {
    updateItem(id, { status: 'queued', error: undefined });
    setRunTick((tick) => tick + 1);
  }

  function removeItem(id: string) {
    setItems((previous) => previous.filter((item) => item.id !== id));
  }

  const blocked = storage.full;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Enviar imagens"
      maxWidth="580px"
      closeDisabled={busy}
      dataTestId="upload-modal"
    >
      <Intro>
        NÃO MANDE FOTO DA PEÇA! Deus abençoe.
      </Intro>

      {storage.full ? (
        <Notice $tone="full" role="alert">
          <FiAlertCircle size={16} aria-hidden="true" />
          <span>
            O armazenamento está cheio ({formatMiB(storage.usedBytes)} de{' '}
            {formatMiB(storage.limitBytes)}). Novos uploads estão pausados.
          </span>
        </Notice>
      ) : storage.warning ? (
        <Notice $tone="warning" role="status">
          <FiAlertCircle size={16} aria-hidden="true" />
          <span>
            Armazenamento em {Math.round((storage.usedBytes / storage.limitBytes) * 100)}% do
            limite. Ainda cabem aproximadamente {storage.estimatedRemainingImages} imagens.
          </span>
        </Notice>
      ) : null}

      <DropZone
        htmlFor={inputId}
        $dragging={dragging && !blocked}
        $disabled={blocked}
        onDragOver={(event) => {
          event.preventDefault();
          if (!blocked) setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragging(false);
        }}
        onDrop={(event) => {
          if (blocked) {
            event.preventDefault();
            return;
          }
          handleDrop(event);
        }}
      >
        <DropIcon aria-hidden="true">
          <FiUploadCloud size={20} />
        </DropIcon>
        <DropTitle>{blocked ? 'Uploads pausados' : 'Arraste imagens ou clique para escolher'}</DropTitle>
        <DropHint>
          Até 1 MB por arquivo · JPEG, PNG, WebP, GIF ou AVIF. Você pode selecionar vários arquivos.
        </DropHint>
        <VisuallyHiddenInput
          id={inputId}
          type="file"
          accept={ACCEPTED_FILE_ACCEPT}
          multiple
          disabled={blocked}
          onChange={(event) => {
            if (event.target.files) addFiles(event.target.files);
            event.target.value = '';
          }}
        />
      </DropZone>

      {items.length > 0 && (
        <>
          <QueueHeader>
            <span>
              {counts.done} de {counts.total} {counts.total === 1 ? 'arquivo concluído' : 'arquivos concluídos'}
              {counts.failed > 0 ? ` · ${counts.failed} com erro` : ''}
            </span>
            {busy && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <FiRefreshCw size={13} aria-hidden="true" /> Enviando em sequência…
              </span>
            )}
          </QueueHeader>
          <QueueList aria-label="Fila de upload">
            {items.map((item) => {
              const label = statusLabel(item);
              const active = item.status === 'uploading' || item.status === 'processing';
              return (
                <QueueRow key={item.id} data-testid="upload-item" data-status={item.status}>
                  <FileBadge $error={item.status === 'error'} aria-hidden="true">
                    {item.status === 'error' ? (
                      <FiAlertCircle size={16} />
                    ) : item.status === 'done' ? (
                      <FiCheckCircle size={16} color="var(--color-success)" />
                    ) : (
                      <FiFilePlus size={16} />
                    )}
                  </FileBadge>
                  <ItemBody>
                    <ItemTop>
                      <ItemName title={item.name}>{item.name}</ItemName>
                      <ItemSize>{formatBytes(item.sizeBytes)}</ItemSize>
                    </ItemTop>
                    <StatusLine $tone={label.tone} role={item.status === 'error' ? 'alert' : undefined}>
                      {label.text}
                    </StatusLine>
                    <ProgressTrack aria-hidden="true">
                      <ProgressFill $status={item.status} />
                    </ProgressTrack>
                  </ItemBody>
                  <RowActions>
                    {item.status === 'error' && item.mimeType && !blocked && (
                      <TinyButton
                        type="button"
                        onClick={() => retryItem(item.id)}
                        aria-label={`Tentar novamente ${item.name}`}
                        title="Tentar novamente"
                      >
                        <FiRefreshCw size={14} aria-hidden="true" />
                      </TinyButton>
                    )}
                    {!active && (
                      <TinyButton
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remover ${item.name} da lista`}
                        title="Remover da lista"
                      >
                        <FiTrash2 size={14} aria-hidden="true" />
                      </TinyButton>
                    )}
                  </RowActions>
                </QueueRow>
              );
            })}
          </QueueList>
        </>
      )}

      <Footer>
        <FooterHint>
          {busy
            ? 'Aguarde os uploads em andamento para fechar.'
            : items.length > 0
              ? 'As imagens concluídas já aparecem na galeria.'
              : ''}
        </FooterHint>
        <DoneButton type="button" onClick={handleClose} disabled={busy}>
          {busy ? 'Enviando…' : items.length > 0 ? 'Concluir' : 'Fechar'}
        </DoneButton>
      </Footer>
    </Modal>
  );
}
