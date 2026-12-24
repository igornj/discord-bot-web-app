'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  FiAlertCircle,
  FiArchive,
  FiClock,
  FiHardDrive,
  FiImage,
  FiLoader,
  FiRefreshCw,
  FiRotateCcw,
  FiTrash2,
  FiUser,
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import styled from 'styled-components';

import { Modal } from '@/components/Modal';
import { AppHeader } from '@/components/Header';
import { formatBytes, formatDateTime, formatDimensions } from '@/lib/format';
import { apiFetch, getErrorMessage } from '@/lib/http/client';
import type {
  ArchiveListResponse,
  ArchivedImage,
  MeResponse,
  MeUser,
  PurgeResponse,
  RestoreResponse,
  StorageSnapshot,
} from '@/types/api';

const PAGE_SIZE = 30;
const PURGE_CONFIRMATION = 'EXCLUIR';

const Main = styled.main`
  max-width: 1160px;
  margin: 0 auto;
  padding: 28px 24px 72px;

  @media (max-width: 720px) {
    padding: 20px 14px 56px;
  }
`;

const TitleRow = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 18px;
`;

const Heading = styled.h1`
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1.15;

  @media (max-width: 720px) {
    font-size: 25px;
  }
`;

const Subtitle = styled.p`
  max-width: 640px;
  margin-top: 6px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.55;
`;

const ArchivePill = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border-soft);
  background: var(--color-surface-translucent);
  color: var(--color-text-secondary);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;

  strong {
    color: var(--color-text);
    font-weight: 700;
  }
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 20px;

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.article`
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-soft);
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
`;

const Preview = styled.a`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 4 / 3;
  background: var(--color-thumb-bg);
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 220ms ease;
  }

  &:hover img {
    transform: scale(1.02);
  }
`;

const PreviewPlaceholder = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--color-text-tertiary);
  font-size: 12.5px;
  font-weight: 600;
`;

const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px 16px;
  flex: 1;
`;

const CardTitle = styled.h2`
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.01em;
  line-height: 1.35;
  overflow-wrap: anywhere;
`;

const Byline = styled.p`
  color: var(--color-text-secondary);
  font-size: 12.5px;
  line-height: 1.4;
`;

const MetaList = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 5px 10px;
  margin: 2px 0 0;
  color: var(--color-text-secondary);
  font-size: 12px;

  dt {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--color-text-tertiary);
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: auto;
  padding-top: 6px;
`;

const ActionButton = styled.button<{ $variant: 'neutral' | 'primary' | 'danger' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 0 14px;
  border-radius: var(--radius-pill);
  border: 1px solid
    ${({ $variant }) =>
      $variant === 'danger'
        ? 'var(--color-danger-border)'
        : $variant === 'primary'
          ? 'transparent'
          : 'var(--color-border)'};
  background: ${({ $variant }) =>
    $variant === 'danger'
      ? 'var(--color-danger-bg)'
      : $variant === 'primary'
        ? 'var(--color-accent)'
        : 'var(--color-surface)'};
  color: ${({ $variant }) =>
    $variant === 'danger'
      ? 'var(--color-danger-text)'
      : $variant === 'primary'
        ? 'var(--color-accent-contrast)'
        : 'var(--color-text)'};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease, opacity 140ms ease, border-color 140ms ease;

  &:hover:not(:disabled) {
    background: ${({ $variant }) =>
      $variant === 'danger'
        ? 'var(--color-danger-bg)'
        : $variant === 'primary'
          ? 'var(--color-accent-hover)'
          : 'var(--color-bg)'};
    border-color: ${({ $variant }) =>
      $variant === 'danger' ? 'var(--color-danger)' : undefined};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const StateCard = styled.section`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 64px 24px;
  border-radius: var(--radius-lg);
  border: 1px dashed var(--color-border);
  background: var(--color-surface-translucent);
  text-align: center;
`;

const StateIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: var(--color-surface-muted);
  color: var(--color-text-secondary);
`;

const StateTitle = styled.h2`
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.01em;
`;

const StateText = styled.p`
  max-width: 440px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.55;
`;

const LoadMoreWrap = styled.div`
  display: flex;
  justify-content: center;
  margin-top: 30px;
`;

const InlineError = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 24px;
  padding: 12px 16px;
  border-radius: 12px;
  background: var(--color-danger-bg);
  color: var(--color-danger-text);
  font-size: 13.5px;
`;

const PurgeText = styled.div`
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.6;

  strong {
    color: var(--color-text);
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  p + p {
    margin-top: 10px;
  }
`;

const PurgeLabel = styled.label`
  display: block;
  margin-top: 18px;
  color: var(--color-text);
  font-size: 13px;
  font-weight: 600;
`;

const PurgeInput = styled.input`
  width: 100%;
  margin-top: 7px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 14px;
  letter-spacing: 0.03em;

  &:focus {
    outline: 2px solid var(--color-focus);
    outline-offset: 1px;
    border-color: transparent;
  }
`;

const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 22px;
`;

const DialogButton = styled.button<{ $danger?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-pill);
  border: 1px solid ${({ $danger }) => ($danger ? 'transparent' : 'var(--color-border)')};
  background: ${({ $danger }) => ($danger ? 'var(--color-danger)' : 'var(--color-surface)')};
  color: ${({ $danger }) =>
    $danger ? 'var(--color-on-danger)' : 'var(--color-text)'};
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: ${({ $danger }) =>
      $danger ? 'var(--color-danger-hover)' : 'var(--color-bg)'};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

function archivedByline(item: ArchivedImage): string {
  if (item.isLegacy || !item.uploaderName) return 'Acervo antigo';
  return `Enviado por ${item.uploaderName}`;
}

function archivedByLabel(item: ArchivedImage): string {
  if (item.archivedByName) return item.archivedByName;
  if (item.archivedByDiscordId) return `ID ${item.archivedByDiscordId}`;
  return 'Administrador';
}

export interface ArchiveClientProps {
  user: MeUser;
  initialStorage: StorageSnapshot;
  initialData: ArchiveListResponse;
}

export function ArchiveClient({ user, initialStorage, initialData }: ArchiveClientProps) {
  const [items, setItems] = useState<ArchivedImage[]>(initialData.items);
  const [nextCursor, setNextCursor] = useState<string | null>(initialData.nextCursor);
  const [archiveBytes, setArchiveBytes] = useState(initialData.archiveBytes);
  const [storage, setStorage] = useState<StorageSnapshot>(initialStorage);

  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [purgeTarget, setPurgeTarget] = useState<ArchivedImage | null>(null);
  const [purgeInput, setPurgeInput] = useState('');
  const [purging, setPurging] = useState(false);

  const refreshStorage = useCallback(async () => {
    try {
      const data = await apiFetch<MeResponse>('/api/me');
      setStorage(data.storage);
    } catch {
      // Indicador atualizado na próxima ação.
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const data = await apiFetch<ArchiveListResponse>(
        `/api/archive?limit=${PAGE_SIZE}&cursor=${encodeURIComponent(nextCursor)}`,
      );
      setItems((previous) => {
        const known = new Set(previous.map((item) => item.id));
        return [...previous, ...data.items.filter((item) => !known.has(item.id))];
      });
      setNextCursor(data.nextCursor);
      setArchiveBytes(data.archiveBytes);
    } catch (error) {
      setLoadMoreError(getErrorMessage(error));
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore]);

  async function handleRestore(item: ArchivedImage) {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await apiFetch<RestoreResponse>(`/api/archive/${item.id}/restore`, { method: 'POST' });
      toast.success(`“${item.title}” foi restaurada e voltou para a galeria.`);
      setItems((previous) => previous.filter((entry) => entry.id !== item.id));
      setArchiveBytes((previous) => Math.max(0, previous - item.sizeBytes));
      void refreshStorage();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  function openPurge(item: ArchivedImage) {
    setPurgeTarget(item);
    setPurgeInput('');
  }

  function closePurge() {
    if (purging) return;
    setPurgeTarget(null);
    setPurgeInput('');
  }

  async function handleConfirmPurge() {
    if (!purgeTarget || purging) return;
    if (purgeInput.trim().toUpperCase() !== PURGE_CONFIRMATION) return;

    setPurging(true);
    const target = purgeTarget;
    try {
      const result = await apiFetch<PurgeResponse>(`/api/archive/${target.id}`, {
        method: 'DELETE',
      });
      toast.success(`“${target.title}” foi excluída permanentemente.`);
      setItems((previous) => previous.filter((entry) => entry.id !== target.id));
      setArchiveBytes((previous) =>
        Math.max(0, previous - (result.freedBytes || target.sizeBytes)),
      );
      setPurgeTarget(null);
      setPurgeInput('');
      void refreshStorage();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPurging(false);
    }
  }

  const isEmpty = items.length === 0;
  const canConfirmPurge = purgeInput.trim().toUpperCase() === PURGE_CONFIRMATION;
  const totalLabel = useMemo(() => {
    if (items.length === 0) return 'Nenhuma imagem arquivada';
    const base = `${items.length}${nextCursor ? '+' : ''} ${
      items.length === 1 && !nextCursor ? 'imagem arquivada' : 'imagens arquivadas'
    }`;
    return base;
  }, [items.length, nextCursor]);

  return (
    <>
      <AppHeader user={user} storage={storage} showUpload={false} />

      <Main>
        <TitleRow>
          <div>
            <Heading>Arquivo</Heading>
            <Subtitle>
              Imagens excluídas da galeria e do /upper. Restaure para devolvê-las ao acervo ou
              exclua permanentemente para liberar espaço no armazenamento.
            </Subtitle>
          </div>
          <ArchivePill
            role="status"
            aria-label={`Arquivo: ${formatBytes(archiveBytes)} em ${totalLabel}`}
          >
            <FiHardDrive size={14} aria-hidden="true" />
            <span>
              Arquivo: <strong>{formatBytes(archiveBytes)}</strong> · {totalLabel}
            </span>
          </ArchivePill>
        </TitleRow>

        {isEmpty ? (
          <StateCard data-testid="archive-empty">
            <StateIcon aria-hidden="true">
              <FiArchive size={24} />
            </StateIcon>
            <StateTitle>O arquivo está vazio</StateTitle>
            <StateText>
              Quando uma imagem for excluída da galeria, ela aparecerá aqui e poderá ser restaurada
              ou excluída permanentemente por um administrador.
            </StateText>
          </StateCard>
        ) : (
          <>
            <Grid data-testid="archive-grid">
              {items.map((item) => {
                const busy = busyId === item.id;
                const preview = item.previewUrl;
                return (
                  <Card key={item.id} data-testid="archive-card">
                    {preview ? (
                      <Preview
                        href={preview}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Abrir prévia de ${item.title}`}
                      >
                        <img
                          src={preview}
                          alt={`Prévia de ${item.title}`}
                          loading="lazy"
                          decoding="async"
                        />
                      </Preview>
                    ) : (
                      <PreviewPlaceholder style={{ aspectRatio: '4 / 3' }}>
                        <FiImage size={26} aria-hidden="true" />
                        Prévia indisponível
                      </PreviewPlaceholder>
                    )}

                    <Body>
                      <div>
                        <CardTitle title={item.title}>{item.title}</CardTitle>
                        <Byline>{archivedByline(item)}</Byline>
                      </div>

                      <MetaList aria-label="Detalhes da imagem arquivada">
                        <dt>
                          <FiClock size={12} aria-hidden="true" /> Enviada
                        </dt>
                        <dd>{formatDateTime(item.finalizedAt ?? item.createdAt)}</dd>
                        <dt>
                          <FiArchive size={12} aria-hidden="true" /> Arquivada
                        </dt>
                        <dd>{formatDateTime(item.archivedAt)}</dd>
                        <dt>
                          <FiUser size={12} aria-hidden="true" /> Por
                        </dt>
                        <dd>{archivedByLabel(item)}</dd>
                        <dt>
                          <FiHardDrive size={12} aria-hidden="true" /> Tamanho
                        </dt>
                        <dd>
                          {formatBytes(item.sizeBytes)}
                          {item.width && item.height
                            ? ` · ${formatDimensions(item.width, item.height)}`
                            : ''}
                        </dd>
                      </MetaList>

                      <Actions>
                        <ActionButton
                          type="button"
                          $variant="primary"
                          onClick={() => handleRestore(item)}
                          disabled={busyId !== null || purging}
                        >
                          {busy ? (
                            <FiLoader size={14} aria-hidden="true" />
                          ) : (
                            <FiRotateCcw size={14} aria-hidden="true" />
                          )}
                          Restaurar
                        </ActionButton>
                        <ActionButton
                          type="button"
                          $variant="danger"
                          onClick={() => openPurge(item)}
                          disabled={busyId !== null || purging}
                        >
                          <FiTrash2 size={14} aria-hidden="true" />
                          Excluir permanentemente
                        </ActionButton>
                      </Actions>
                    </Body>
                  </Card>
                );
              })}
            </Grid>

            {nextCursor && (
              <LoadMoreWrap>
                <ActionButton
                  type="button"
                  $variant="neutral"
                  onClick={loadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? (
                    <FiLoader size={15} aria-hidden="true" />
                  ) : (
                    <FiRefreshCw size={14} aria-hidden="true" />
                  )}
                  {loadingMore ? 'Carregando…' : 'Carregar mais'}
                </ActionButton>
              </LoadMoreWrap>
            )}

            {loadMoreError && (
              <InlineError role="alert">
                <FiAlertCircle size={16} aria-hidden="true" />
                <span>{loadMoreError}</span>
                <ActionButton
                  type="button"
                  $variant="neutral"
                  onClick={loadMore}
                  disabled={loadingMore}
                >
                  Tentar novamente
                </ActionButton>
              </InlineError>
            )}
          </>
        )}
      </Main>

      <Modal
        open={purgeTarget !== null}
        onClose={closePurge}
        title="Excluir permanentemente?"
        maxWidth="460px"
        closeDisabled={purging}
        dataTestId="purge-dialog"
      >
        <PurgeText>
          <p>
            A imagem <strong>{purgeTarget?.title}</strong> será removida de vez do arquivo. Esta
            ação é irreversível: não será possível restaurá-la.
          </p>
          <p>O espaço ocupado por ela ({formatBytes(purgeTarget?.sizeBytes ?? 0)}) será liberado.</p>
        </PurgeText>

        <PurgeLabel htmlFor="purge-confirmation">
          Digite <strong>{PURGE_CONFIRMATION}</strong> para confirmar
          <PurgeInput
            id="purge-confirmation"
            data-autofocus
            autoComplete="off"
            value={purgeInput}
            onChange={(event) => setPurgeInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && canConfirmPurge) {
                event.preventDefault();
                void handleConfirmPurge();
              }
            }}
            disabled={purging}
            placeholder={PURGE_CONFIRMATION}
            aria-label={`Digite ${PURGE_CONFIRMATION} para confirmar a exclusão permanente`}
          />
        </PurgeLabel>

        <DialogActions>
          <DialogButton type="button" onClick={closePurge} disabled={purging}>
            Cancelar
          </DialogButton>
          <DialogButton
            type="button"
            $danger
            onClick={() => void handleConfirmPurge()}
            disabled={!canConfirmPurge || purging}
          >
            {purging && <FiLoader size={14} aria-hidden="true" />}
            Excluir permanentemente
          </DialogButton>
        </DialogActions>
      </Modal>
    </>
  );
}
