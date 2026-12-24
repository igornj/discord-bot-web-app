'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiAlertCircle, FiImage, FiLoader, FiRefreshCw, FiUploadCloud } from 'react-icons/fi';
import { toast } from 'react-toastify';
import styled from 'styled-components';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { GalleryGrid } from '@/components/Gallery/GalleryGrid';
import { GalleryToolbar, StorageNotice } from '@/components/Gallery/GalleryToolbar';
import { AppHeader } from '@/components/Header';
import { Lightbox } from '@/components/Lightbox';
import { UploadModal } from '@/components/UploadModal';
import { getErrorMessage, apiFetch } from '@/lib/http/client';
import { downloadImagesAsZip } from '@/lib/images/zip';
import type {
  GalleryImage,
  GalleryListResponse,
  MeResponse,
  MeUser,
  StorageSnapshot,
} from '@/types/api';

export const MAX_ZIP_SELECTION = 50;
const PAGE_SIZE = 30;

const Main = styled.main`
  max-width: 1320px;
  margin: 0 auto;
  padding: 28px 24px 72px;

  @media (max-width: 720px) {
    padding: 20px 14px 56px;
  }
`;

const TitleRow = styled.div`
  display: flex;
  align-items: baseline;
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
  margin-top: 5px;
  color: var(--color-text-secondary);
  font-size: 14px;
`;

const Count = styled.span`
  color: var(--color-text-tertiary);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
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
  max-width: 420px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.55;
`;

const ActionButton = styled.button<{ $primary?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 18px;
  margin-top: 4px;
  border-radius: var(--radius-pill);
  border: 1px solid ${({ $primary }) => ($primary ? 'transparent' : 'var(--color-border)')};
  background: ${({ $primary }) => ($primary ? 'var(--color-accent)' : 'var(--color-surface)')};
  color: ${({ $primary }) => ($primary ? 'var(--color-accent-contrast)' : 'var(--color-text)')};
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease, opacity 140ms ease;

  &:hover:not(:disabled) {
    background: ${({ $primary }) => ($primary ? 'var(--color-accent-hover)' : 'var(--color-bg)')};
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const LoadMoreWrap = styled.div`
  display: flex;
  justify-content: center;
  margin-top: 34px;
`;

const InlineError = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 26px;
  padding: 12px 16px;
  border-radius: 12px;
  background: var(--color-danger-bg);
  color: var(--color-danger-text);
  font-size: 13.5px;
`;

export interface GalleryClientProps {
  user: MeUser;
  initialStorage: StorageSnapshot;
  initialImages: GalleryImage[];
  initialNextCursor: string | null;
}

export function GalleryClient({
  user,
  initialStorage,
  initialImages,
  initialNextCursor,
}: GalleryClientProps) {
  const [images, setImages] = useState<GalleryImage[]>(initialImages);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [storage, setStorage] = useState<StorageSnapshot>(initialStorage);

  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [downloadingZip, setDownloadingZip] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GalleryImage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);

  const imagesRef = useRef(images);
  const lightboxIndexRef = useRef(lightboxIndex);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    lightboxIndexRef.current = lightboxIndex;
  }, [lightboxIndex]);

  const refreshStorage = useCallback(async () => {
    try {
      const data = await apiFetch<MeResponse>('/api/me');
      setStorage(data.storage);
    } catch {
      // O indicador de armazenamento é atualizado na próxima ação; não bloqueia a UI.
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const data = await apiFetch<GalleryListResponse>(
        `/api/images?limit=${PAGE_SIZE}&cursor=${encodeURIComponent(nextCursor)}`,
      );
      setImages((previous) => {
        const known = new Set(previous.map((image) => image.id));
        const fresh = data.items.filter((image) => !known.has(image.id));
        return [...previous, ...fresh];
      });
      setNextCursor(data.nextCursor);
    } catch (error) {
      setLoadMoreError(getErrorMessage(error));
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore]);

  // A seleção efetiva ignora ids que já saíram da lista.
  const selectedImages = useMemo(
    () => images.filter((image) => selectedIds.has(image.id)),
    [images, selectedIds],
  );

  function toggleSelectionMode() {
    setSelectionMode((previous) => {
      if (previous) setSelectedIds(new Set());
      return !previous;
    });
  }

  function toggleSelect(image: GalleryImage) {
    setSelectedIds((previous) => {
      // Descarta ids obsoletos antes de contar o limite.
      const next = new Set(
        Array.from(previous).filter((id) => imagesRef.current.some((item) => item.id === id)),
      );
      if (next.has(image.id)) {
        next.delete(image.id);
        return next;
      }
      if (next.size >= MAX_ZIP_SELECTION) {
        toast.info(`Selecione no máximo ${MAX_ZIP_SELECTION} imagens por vez para baixar em ZIP.`);
        return previous;
      }
      next.add(image.id);
      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  async function handleDownloadSelected() {
    if (selectedImages.length === 0 || downloadingZip) return;
    setDownloadingZip(true);
    try {
      await downloadImagesAsZip(
        selectedImages.map((image) => ({
          title: image.title,
          url: image.downloadUrl,
          lastModified: image.finalizedAt ?? image.createdAt,
        })),
        { filename: 'upper-moments.zip' },
      );
      toast.success(
        selectedImages.length === 1
          ? 'Download iniciado.'
          : `ZIP com ${selectedImages.length} imagens gerado.`,
      );
    } catch (error) {
      toast.error(`Não foi possível gerar o ZIP: ${getErrorMessage(error)}`);
    } finally {
      setDownloadingZip(false);
    }
  }

  function handleUploaded(image: GalleryImage) {
    setImages((previous) => {
      if (previous.some((item) => item.id === image.id)) return previous;
      return [image, ...previous];
    });
    if (lightboxIndexRef.current !== null) {
      setLightboxIndex((current) => (current === null ? null : current + 1));
    }
  }

  function handleUploadClose() {
    setUploadOpen(false);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    const target = deleteTarget;
    try {
      await apiFetch(`/api/images/${target.id}`, { method: 'DELETE' });
      toast.success('Imagem movida para o arquivo. O admin pode restaurá-la.');

      const nextImages = imagesRef.current.filter((image) => image.id !== target.id);
      setImages(nextImages);

      const currentIndex = lightboxIndexRef.current;
      if (currentIndex !== null) {
        if (nextImages.length === 0) {
          setLightboxIndex(null);
        } else {
          setLightboxIndex(Math.min(currentIndex, nextImages.length - 1));
        }
      }

      setSelectedIds((previous) => {
        if (!previous.has(target.id)) return previous;
        const next = new Set(previous);
        next.delete(target.id);
        return next;
      });
      setDeleteTarget(null);
      void refreshStorage();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  const isEmpty = images.length === 0;
  const lightboxOpen = lightboxIndex !== null && !isEmpty;

  return (
    <>
      <AppHeader
        user={user}
        storage={storage}
        onUploadClick={() => setUploadOpen(true)}
        showUpload
      />

      <Main>
        <TitleRow>
          <div>
            <Heading>Galeria</Heading>
            <Subtitle>Fotos dos rolês e membros do clan.</Subtitle>
          </div>
          <Count>
            {images.length}
            {nextCursor ? '+' : ''} {images.length === 1 && !nextCursor ? 'imagem' : 'imagens'}
          </Count>
        </TitleRow>

        <StorageNotice storage={storage} />

        {isEmpty ? (
          <StateCard data-testid="gallery-empty">
            <StateIcon aria-hidden="true">
              <FiImage size={24} />
            </StateIcon>
            <StateTitle>Nenhuma imagem na galeria ainda</StateTitle>
            <StateText>
              Envie a primeira foto para começar o acervo. Arquivos de até 1 MB nos formatos JPEG,
              PNG, WebP, GIF ou AVIF.
            </StateText>
            <ActionButton
              type="button"
              $primary
              onClick={() => setUploadOpen(true)}
              disabled={storage.full}
              title={storage.full ? 'Armazenamento cheio: uploads pausados' : undefined}
            >
              <FiUploadCloud size={16} aria-hidden="true" />
              {storage.full ? 'Uploads pausados' : 'Enviar imagens'}
            </ActionButton>
          </StateCard>
        ) : (
          <>
            <GalleryToolbar
              selectionMode={selectionMode}
              onToggleSelectionMode={toggleSelectionMode}
              selectedCount={selectedImages.length}
              downloading={downloadingZip}
              onDownloadSelected={handleDownloadSelected}
              onClearSelection={clearSelection}
            />

            <GalleryGrid
              images={images}
              selectionMode={selectionMode}
              selectedIds={selectedIds}
              onOpen={(index) => setLightboxIndex(index)}
              onToggleSelect={toggleSelect}
              onDelete={(image) => setDeleteTarget(image)}
            />

            {nextCursor && (
              <LoadMoreWrap>
                <ActionButton type="button" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? (
                    <FiLoader size={16} aria-hidden="true" />
                  ) : (
                    <FiRefreshCw size={15} aria-hidden="true" />
                  )}
                  {loadingMore ? 'Carregando…' : 'Carregar mais'}
                </ActionButton>
              </LoadMoreWrap>
            )}

            {loadMoreError && (
              <InlineError role="alert">
                <FiAlertCircle size={16} aria-hidden="true" />
                <span>{loadMoreError}</span>
                <ActionButton type="button" onClick={loadMore} disabled={loadingMore}>
                  Tentar novamente
                </ActionButton>
              </InlineError>
            )}
          </>
        )}
      </Main>

      {lightboxOpen && lightboxIndex !== null && (
        <Lightbox
          images={images}
          index={Math.min(lightboxIndex, images.length - 1)}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(nextIndex) => setLightboxIndex(nextIndex)}
          onDelete={(image) => setDeleteTarget(image)}
        />
      )}

      <UploadModal
        open={uploadOpen}
        storage={storage}
        onClose={handleUploadClose}
        onUploaded={handleUploaded}
        onStorageRefresh={() => {
          void refreshStorage();
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Mover imagem para o arquivo?"
        confirmLabel="Mover para o arquivo"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      >
        <p>
          A imagem <strong>{deleteTarget?.title}</strong> sairá da galeria e deixará de aparecer no
          /upper.
        </p>
        <p>
          Ela será mantida no arquivo e só poderá ser restaurada por um administrador. O espaço do
          arquivo original só é liberado com exclusão permanente.
        </p>
      </ConfirmDialog>
    </>
  );
}
