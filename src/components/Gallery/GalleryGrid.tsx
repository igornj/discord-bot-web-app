'use client';

import { useState } from 'react';
import { FiCheck, FiTrash2 } from 'react-icons/fi';
import styled, { keyframes } from 'styled-components';

import { formatDateLong, getDateKey } from '@/lib/format';
import type { GalleryImage } from '@/types/api';

const shimmer = keyframes`
  0% { background-position: 100% 0; }
  100% { background-position: -100% 0; }
`;

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 30px;
`;

const GroupSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const GroupHeader = styled.div`
  display: flex;
  align-items: baseline;
  gap: 9px;
`;

const GroupTitle = styled.h2`
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.01em;
`;

const GroupCount = styled.span`
  color: var(--color-text-tertiary);
  font-size: 12.5px;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 22px 18px;

  @media (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 10px;
  }
`;

const Card = styled.article`
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Media = styled.div`
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--color-thumb-bg);
  box-shadow: var(--shadow-sm);
`;

const OpenButton = styled.button<{ $selected: boolean }>`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  display: block;
  outline-offset: -3px;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 0 transparent;
    transition: box-shadow 140ms ease, background 140ms ease;
    pointer-events: none;
  }

  &:hover::after {
    background: var(--color-hover-tint);
  }

  ${({ $selected }) =>
    $selected &&
    `
    &::after {
      box-shadow: inset 0 0 0 3px var(--color-selection-ring);
      background: var(--color-selection-tint);
    }
  `}
`;

const Thumb = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 260ms cubic-bezier(0.2, 0.7, 0.2, 1);

  ${OpenButton}:hover & {
    transform: scale(1.025);
  }
`;

const ThumbFallback = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(
    110deg,
    var(--color-skeleton-base) 30%,
    var(--color-skeleton-highlight) 50%,
    var(--color-skeleton-base) 70%
  );
  background-size: 200% 100%;
  animation: ${shimmer} 1.4s linear infinite;
  color: var(--color-text-tertiary);
  font-size: 12px;
  font-weight: 600;
`;

const SelectIndicator = styled.span<{ $selected: boolean; $visible: boolean }>`
  position: absolute;
  top: 9px;
  left: 9px;
  z-index: 2;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: ${({ $visible }) => ($visible ? 'flex' : 'none')};
  align-items: center;
  justify-content: center;
  border: 2px solid
    ${({ $selected }) =>
      $selected ? 'var(--color-selection-ring)' : 'rgba(255, 255, 255, 0.92)'};
  background: ${({ $selected }) =>
    $selected ? 'var(--color-selection-ring)' : 'rgba(0, 0, 0, 0.22)'};
  color: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
  pointer-events: none;
`;

const DeleteButton = styled.button`
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 3;
  width: 30px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: var(--color-danger);
  color: var(--color-on-danger);
  cursor: pointer;
  opacity: 0;
  transition: opacity 140ms ease, background 140ms ease;
  backdrop-filter: blur(6px);

  &:hover,
  &:focus-visible {
    background: var(--color-danger-hover);
  }

  ${Card}:hover &,
  ${Card}:focus-within & {
    opacity: 1;
  }

  @media (hover: none) {
    opacity: 1;
  }
`;

const Caption = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 0 2px;
  min-width: 0;
`;

const Title = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text);
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.4;
`;

const Byline = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 1.4;
`;

function GalleryThumbnail({ image }: { image: GalleryImage }) {
  const primary = image.thumbnailUrl || image.originalUrl;
  const original = image.originalUrl;
  const [failedPrimary, setFailedPrimary] = useState<string | null>(null);
  const [failedOriginal, setFailedOriginal] = useState(false);

  const useOriginal = failedPrimary === primary && Boolean(original) && original !== primary;
  const src = useOriginal ? original : primary;
  const failed = failedOriginal || !src || (failedPrimary === primary && !useOriginal);

  if (failed) {
    return <ThumbFallback aria-hidden="true">Sem prévia</ThumbFallback>;
  }

  return (
    <Thumb
      src={src}
      alt={`Miniatura de ${image.title}`}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (!useOriginal && original && original !== primary) {
          setFailedPrimary(primary);
        } else {
          setFailedOriginal(true);
        }
      }}
    />
  );
}

export interface GalleryGridProps {
  images: GalleryImage[];
  selectionMode: boolean;
  selectedIds: ReadonlySet<string>;
  onOpen: (index: number) => void;
  onToggleSelect: (image: GalleryImage) => void;
  onDelete: (image: GalleryImage) => void;
}

interface ImageGroup {
  key: string;
  label: string;
  entries: Array<{ image: GalleryImage; index: number }>;
}

function groupImages(images: GalleryImage[]): ImageGroup[] {
  const groups: ImageGroup[] = [];
  const indexByKey = new Map<string, number>();

  images.forEach((image, index) => {
    const dateValue = image.finalizedAt ?? image.createdAt;
    const key = getDateKey(dateValue);
    let groupIndex = indexByKey.get(key);
    if (groupIndex === undefined) {
      groupIndex = groups.length;
      indexByKey.set(key, groupIndex);
      groups.push({ key, label: formatDateLong(dateValue), entries: [] });
    }
    groups[groupIndex].entries.push({ image, index });
  });

  return groups;
}

export function GalleryGrid({
  images,
  selectionMode,
  selectedIds,
  onOpen,
  onToggleSelect,
  onDelete,
}: GalleryGridProps) {
  const groups = groupImages(images);

  return (
    <Wrap data-testid="gallery-grid">
      {groups.map((group) => (
        <GroupSection key={group.key} aria-label={group.label}>
          <GroupHeader>
            <GroupTitle>{group.label}</GroupTitle>
            <GroupCount>
              {group.entries.length} {group.entries.length === 1 ? 'imagem' : 'imagens'}
            </GroupCount>
          </GroupHeader>
          <Grid>
            {group.entries.map(({ image, index }) => {
              const selected = selectedIds.has(image.id);
              const byline =
                image.isLegacy || !image.uploaderName
                  ? 'Acervo antigo'
                  : `Enviado por ${image.uploaderName}`;
              return (
                <Card key={image.id} data-testid="gallery-card">
                  <Media>
                    <OpenButton
                      type="button"
                      $selected={selectionMode && selected}
                      onClick={() => (selectionMode ? onToggleSelect(image) : onOpen(index))}
                      aria-label={
                        selectionMode
                          ? `${selected ? 'Desmarcar' : 'Selecionar'} ${image.title}`
                          : `Abrir ${image.title}`
                      }
                      aria-pressed={selectionMode ? selected : undefined}
                    >
                      <GalleryThumbnail image={image} />
                    </OpenButton>
                    {selectionMode && (
                      <SelectIndicator $selected={selected} $visible aria-hidden="true">
                        {selected && <FiCheck size={14} strokeWidth={3} />}
                      </SelectIndicator>
                    )}
                    {image.canDelete && (
                      <DeleteButton
                        type="button"
                        onClick={() => onDelete(image)}
                        aria-label={`Excluir ${image.title}`}
                        title="Excluir (mover para o arquivo)"
                      >
                        <FiTrash2 size={14} aria-hidden="true" />
                      </DeleteButton>
                    )}
                  </Media>
                  <Caption>
                    <Title title={image.title}>{image.title}</Title>
                    <Byline title={byline}>{byline}</Byline>
                  </Caption>
                </Card>
              );
            })}
          </Grid>
        </GroupSection>
      ))}
    </Wrap>
  );
}
