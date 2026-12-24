'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiChevronLeft, FiChevronRight, FiDownload, FiImage, FiTrash2, FiX } from 'react-icons/fi';
import styled, { keyframes } from 'styled-components';

import { formatBytes, formatDateTime, formatDimensions, formatMimeType } from '@/lib/format';
import type { GalleryImage } from '@/types/api';

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  flex-direction: column;
  background: var(--lightbox-bg);
  color: var(--lightbox-text);
  animation: ${fadeIn} 150ms ease-out;

  *:focus-visible {
    outline-color: var(--lightbox-focus);
  }
`;

const TopBar = styled.div`
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  color: var(--lightbox-text-secondary);
  font-size: 13px;
`;

const Counter = styled.span`
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
`;

const TopActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const CircleButton = styled.button<{ $large?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${({ $large }) => ($large ? '44px' : '38px')};
  height: ${({ $large }) => ($large ? '44px' : '38px')};
  border: 0;
  border-radius: 50%;
  background: ${({ $large }) =>
    $large ? 'var(--lightbox-button-bg)' : 'var(--lightbox-button-bg-active)'};
  color: var(--lightbox-text);
  cursor: pointer;
  transition: background 140ms ease, opacity 140ms ease;

  &:hover:not(:disabled) {
    background: var(--lightbox-button-bg-hover);
  }

  &:disabled {
    opacity: 0.28;
    cursor: default;
  }
`;

const Stage = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 74px;

  @media (max-width: 720px) {
    padding: 4px 12px 8px;
  }
`;

const Image = styled.img`
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 4px;
  box-shadow: var(--lightbox-image-shadow);
  user-select: none;
`;

const StageMessage = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--lightbox-text-secondary);
  font-size: 14px;
  text-align: center;
`;

const NavButton = styled.button<{ $side: 'left' | 'right' }>`
  position: absolute;
  top: 50%;
  ${({ $side }) => ($side === 'left' ? 'left: 18px;' : 'right: 18px;')};
  transform: translateY(-50%);
  z-index: 2;
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: var(--lightbox-button-bg);
  color: var(--lightbox-text);
  cursor: pointer;
  transition: background 140ms ease, opacity 140ms ease;

  &:hover:not(:disabled) {
    background: var(--lightbox-button-bg-hover);
  }

  &:disabled {
    opacity: 0;
    pointer-events: none;
  }

  @media (max-width: 720px) {
    width: 38px;
    height: 38px;
    ${({ $side }) => ($side === 'left' ? 'left: 8px;' : 'right: 8px;')};
    background: var(--lightbox-scrim);
  }
`;

const InfoPanel = styled.div`
  flex: none;
  padding: 14px 22px 18px;
  background: linear-gradient(to top, var(--lightbox-scrim), var(--lightbox-scrim-end));
`;

const InfoInner = styled.div`
  max-width: 980px;
  margin: 0 auto;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
`;

const InfoText = styled.div`
  min-width: 0;
  flex: 1;
`;

const Title = styled.h2`
  font-size: 17px;
  font-weight: 650;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
`;

const Byline = styled.p`
  margin-top: 2px;
  color: var(--lightbox-text-secondary);
  font-size: 13px;
`;

const Meta = styled.dl`
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin: 10px 0 0;
  color: var(--lightbox-text-secondary);
  font-size: 12px;

  div {
    display: flex;
    gap: 5px;
  }

  dt {
    color: var(--lightbox-text-tertiary);
  }

  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const ActionLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 15px;
  border-radius: var(--radius-pill);
  background: var(--lightbox-action-bg);
  color: var(--lightbox-action-text);
  font-size: 13px;
  font-weight: 650;
  transition: background 140ms ease;

  &:hover {
    background: var(--lightbox-action-hover);
  }
`;

const DeleteButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 15px;
  border: 1px solid var(--lightbox-border);
  border-radius: var(--radius-pill);
  background: var(--lightbox-button-bg-active);
  color: var(--lightbox-danger-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease;

  &:hover {
    background: var(--lightbox-danger-bg);
    border-color: var(--lightbox-danger-border);
    color: var(--lightbox-text);
  }
`;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export interface LightboxProps {
  images: GalleryImage[];
  index: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
  onDelete: (image: GalleryImage) => void;
}

export function Lightbox({ images, index, onClose, onNavigate, onDelete }: LightboxProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const onNavigateRef = useRef(onNavigate);

  useEffect(() => {
    onCloseRef.current = onClose;
    onNavigateRef.current = onNavigate;
  }, [onClose, onNavigate]);

  const current = images[index] ?? null;

  const [imageErrorUrl, setImageErrorUrl] = useState<string | null>(null);
  const imageError = Boolean(current && imageErrorUrl === current.originalUrl);

  const currentIndexRef = useRef(index);
  const totalRef = useRef(images.length);

  useEffect(() => {
    currentIndexRef.current = index;
    totalRef.current = images.length;
  }, [index, images.length]);

  const byline =
    current?.isLegacy || !current?.uploaderName
      ? 'Acervo antigo'
      : `Enviado por ${current?.uploaderName}`;
  const dateValue = current?.finalizedAt ?? current?.createdAt;

  // Preload neighbors' images
  useEffect(() => {
    if (!current) return;
    const neighbors = [images[index - 1], images[index + 1]].filter(Boolean) as GalleryImage[];
    const preloaders = neighbors.map((neighbor) => {
      const img = new window.Image();
      img.src = neighbor.originalUrl;
      return img;
    });
    return () => {
      preloaders.forEach((img) => {
        img.src = '';
      });
    };
  }, [current, images, index]);

  useEffect(() => {
    if (!current) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const frame = window.requestAnimationFrame(() => {
      const preferred = dialog?.querySelector<HTMLElement>('[data-autofocus]');
      (preferred ?? dialog)?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key === 'ArrowLeft') {
        const next = Math.max(0, currentIndexRef.current - 1);
        if (next !== currentIndexRef.current) {
          event.preventDefault();
          onNavigateRef.current(next);
        }
        return;
      }
      if (event.key === 'ArrowRight') {
        const next = Math.min(totalRef.current - 1, currentIndexRef.current + 1);
        if (next !== currentIndexRef.current) {
          event.preventDefault();
          onNavigateRef.current(next);
        }
        return;
      }
      if (event.key !== 'Tab') return;

      if (!dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.offsetParent !== null || element === document.activeElement,
      );
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || document.activeElement === dialog) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [current]);

  if (!current) return null;

  return createPortal(
    <Overlay
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Visualização expandida: ${current.title}`}
      tabIndex={-1}
      data-testid="lightbox"
    >
      <TopBar>
        <Counter aria-live="polite">
          {index + 1} / {images.length}
        </Counter>
        <TopActions>
          <CircleButton
            type="button"
            onClick={onClose}
            aria-label="Fechar visualização"
            title="Fechar (Esc)"
          >
            <FiX size={19} aria-hidden="true" />
          </CircleButton>
        </TopActions>
      </TopBar>

      <Stage>
        <NavButton
          type="button"
          $side="left"
          onClick={() => onNavigate(index - 1)}
          disabled={index <= 0}
          aria-label="Imagem anterior"
          title="Anterior (←)"
        >
          <FiChevronLeft size={24} aria-hidden="true" />
        </NavButton>

        {imageError ? (
          <StageMessage role="alert">
            <FiImage size={32} aria-hidden="true" />
            <span>Não foi possível carregar a imagem original.</span>
          </StageMessage>
        ) : (
          <Image
            key={current.id}
            src={current.originalUrl}
            alt={current.title}
            onError={() => setImageErrorUrl(current.originalUrl)}
          />
        )}

        <NavButton
          type="button"
          $side="right"
          onClick={() => onNavigate(index + 1)}
          disabled={index >= images.length - 1}
          aria-label="Próxima imagem"
          title="Próxima (→)"
        >
          <FiChevronRight size={24} aria-hidden="true" />
        </NavButton>
      </Stage>

      <InfoPanel>
        <InfoInner>
          <InfoText>
            <Title>{current.title}</Title>
            <Byline>{byline}</Byline>
            <Meta aria-label="Detalhes da imagem">
              <div>
                <dt>Data</dt>
                <dd>{formatDateTime(dateValue)}</dd>
              </div>
              <div>
                <dt>Formato</dt>
                <dd>{formatMimeType(current.mimeType)}</dd>
              </div>
              <div>
                <dt>Dimensões</dt>
                <dd>{formatDimensions(current.width, current.height)}</dd>
              </div>
              <div>
                <dt>Tamanho</dt>
                <dd>{formatBytes(current.sizeBytes)}</dd>
              </div>
            </Meta>
          </InfoText>
          <Actions>
            <ActionLink href={current.downloadUrl} title={`Baixar ${current.title}`}>
              <FiDownload size={15} aria-hidden="true" />
              Baixar
            </ActionLink>
            {current.canDelete && (
              <DeleteButton
                type="button"
                onClick={() => onDelete(current)}
                title="Excluir (mover para o arquivo)"
              >
                <FiTrash2 size={15} aria-hidden="true" />
                Excluir
              </DeleteButton>
            )}
          </Actions>
        </InfoInner>
      </InfoPanel>
    </Overlay>,
    document.body,
  );
}