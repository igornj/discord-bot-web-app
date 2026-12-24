import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { GalleryGrid } from '@/components/Gallery/GalleryGrid';
import { AppHeader } from '@/components/Header';
import { RoleBadge, ROLE_BADGE_COLORS } from '@/components/Header/RoleBadge';
import { UserIdentity } from '@/components/Header/UserIdentity';
import { Lightbox } from '@/components/Lightbox';
import { ThemeProvider } from '@/components/ThemeProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { MeUser, StorageSnapshot } from '@/types/api';

import { makeGalleryImage } from '../helpers';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const storage: StorageSnapshot = {
  usedBytes: 10,
  limitBytes: 100,
  warningPercent: 80,
  warning: false,
  full: false,
  availableBytes: 90,
  averageImageBytes: 10,
  estimatedRemainingImages: 9,
};

const memberUser: MeUser = {
  displayName: 'Ana',
  avatarUrl: 'https://cdn.example/ana.png',
  role: 'member',
  badge: 'UpperClutch',
  permissions: { canDeleteAny: false, canAccessArchive: false },
};

const adminUser: MeUser = {
  displayName: 'Jorge',
  avatarUrl: '',
  role: 'admin',
  badge: 'Jorge',
  permissions: { canDeleteAny: true, canAccessArchive: true },
};

describe('RoleBadge', () => {
  it('exibe o badge com cores provisórias azul/amarelo', () => {
    const { rerender } = render(<RoleBadge badge="UpperClutch" />);
    const clutch = screen.getByTestId('role-badge');
    expect(clutch).toHaveTextContent('UpperClutch');
    expect(clutch).toHaveAttribute('data-badge', 'UpperClutch');
    expect(ROLE_BADGE_COLORS.UpperClutch.color).toBe('#1d4ed8');

    rerender(<RoleBadge badge="Jorge" />);
    const jorge = screen.getByTestId('role-badge');
    expect(jorge).toHaveTextContent('Jorge');
    expect(jorge).toHaveAttribute('data-badge', 'Jorge');
    expect(ROLE_BADGE_COLORS.Jorge.color).toBe('#6b4f00');
  });
});

describe('UserIdentity', () => {
  it('mostra avatar do Discord, nome e badge', () => {
    render(<UserIdentity user={memberUser} />);
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByTestId('role-badge')).toHaveTextContent('UpperClutch');
    const img = screen.getByRole('img', { name: /Ana/ });
    expect(img).toHaveAttribute('src', 'https://cdn.example/ana.png');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('usa fallback quando não há avatar ou a imagem falha', () => {
    render(<UserIdentity user={adminUser} />);
    expect(screen.getByRole('img', { name: /Jorge/ })).toHaveAttribute('src', '/default-avatar.svg');

    const { unmount } = render(<UserIdentity user={memberUser} />);
    const img = screen.getByRole('img', { name: /Ana/ });
    fireEvent.error(img);
    expect(screen.getByRole('img', { name: /Ana/ })).toHaveAttribute('src', '/default-avatar.svg');
    unmount();
  });
});

describe('GalleryGrid', () => {
  it('exibe título, autoria, legado e botão excluir conforme permissão', () => {
    const images = [
      makeGalleryImage({ id: '1', title: 'praia.jpg', uploaderName: 'Ana' }),
      makeGalleryImage({
        id: '2',
        title: 'antiga.png',
        uploaderName: null,
        isLegacy: true,
        canDelete: false,
        createdAt: '2025-05-05T12:00:00.000Z',
        finalizedAt: '2025-05-05T12:00:00.000Z',
      }),
    ];
    const onOpen = vi.fn();
    render(
      <GalleryGrid
        images={images}
        selectionMode={false}
        selectedIds={new Set()}
        onOpen={onOpen}
        onToggleSelect={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    const cards = screen.getAllByTestId('gallery-card');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText('praia.jpg')).toBeInTheDocument();
    expect(within(cards[0]).getByText('Enviado por Ana')).toBeInTheDocument();
    expect(within(cards[0]).getByRole('button', { name: /Excluir praia.jpg/ })).toBeInTheDocument();

    expect(within(cards[1]).getByText('antiga.png')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Acervo antigo')).toBeInTheDocument();
    expect(within(cards[1]).queryByRole('button', { name: /Excluir/ })).not.toBeInTheDocument();

    fireEvent.click(within(cards[0]).getByRole('button', { name: 'Abrir praia.jpg' }));
    expect(onOpen).toHaveBeenCalledWith(0);
  });

  it('em modo seleção alterna seleção em vez de abrir', () => {
    const onOpen = vi.fn();
    const onToggleSelect = vi.fn();
    const image = makeGalleryImage();
    render(
      <GalleryGrid
        images={[image]}
        selectionMode
        selectedIds={new Set([image.id])}
        onOpen={onOpen}
        onToggleSelect={onToggleSelect}
        onDelete={vi.fn()}
      />,
    );
    const button = screen.getByRole('button', { name: 'Desmarcar praia.jpg' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);
    expect(onToggleSelect).toHaveBeenCalledWith(image);
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('Lightbox', () => {
  it('é acessível por teclado, navega, fecha e respeita canDelete', () => {
    const images = [
      makeGalleryImage({ id: '1', title: 'primeira.jpg' }),
      makeGalleryImage({ id: '2', title: 'segunda.jpg', canDelete: false, isLegacy: true, uploaderName: null }),
    ];
    const onClose = vi.fn();
    const onNavigate = vi.fn();
    const onDelete = vi.fn();

    const { rerender } = render(
      <Lightbox images={images} index={0} onClose={onClose} onNavigate={onNavigate} onDelete={onDelete} />,
    );

    const dialog = screen.getByTestId('lightbox');
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imagem anterior' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Próxima imagem' })).toBeEnabled();

    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(onNavigate).toHaveBeenCalledWith(1);

    rerender(
      <Lightbox images={images} index={1} onClose={onClose} onNavigate={onNavigate} onDelete={onDelete} />,
    );
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.getByText('Acervo antigo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Excluir' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Próxima imagem' })).toBeDisabled();

    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(onNavigate).toHaveBeenCalledWith(0);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mostra ação de excluir quando permitido e baixa pela URL de download', () => {
    const image = makeGalleryImage();
    const onDelete = vi.fn();
    render(
      <Lightbox
        images={[image]}
        index={0}
        onClose={vi.fn()}
        onNavigate={vi.fn()}
        onDelete={onDelete}
      />,
    );
    const download = screen.getByRole('link', { name: /Baixar/ });
    expect(download).toHaveAttribute('href', '/api/images/img-1/download');
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(onDelete).toHaveBeenCalledWith(image);
  });

  it('mostra erro de imagem apenas para a URL que falhou e recupera ao navegar', () => {
    const images = [
      makeGalleryImage({ id: '1', title: 'quebrada.jpg', originalUrl: 'https://cdn.example/bad.jpg' }),
      makeGalleryImage({ id: '2', title: 'ok.jpg', originalUrl: 'https://cdn.example/ok.jpg' }),
    ];
    const { rerender } = render(
      <Lightbox images={images} index={0} onClose={vi.fn()} onNavigate={vi.fn()} onDelete={vi.fn()} />,
    );
    const img = screen.getByRole('img', { name: 'quebrada.jpg' });
    fireEvent.error(img);
    expect(screen.getByRole('alert')).toHaveTextContent(/Não foi possível carregar/);

    rerender(
      <Lightbox images={images} index={1} onClose={vi.fn()} onNavigate={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.getByRole('img', { name: 'ok.jpg' })).toHaveAttribute(
      'src',
      'https://cdn.example/ok.jpg',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('AppHeader', () => {
  it('mostra link do arquivo apenas para Jorge e badge único', async () => {
    const { rerender } = render(
      <ThemeProvider>
        <AppHeader user={memberUser} storage={storage} showUpload={false} />
      </ThemeProvider>,
    );
    expect(screen.queryByRole('link', { name: /Arquivo/ })).not.toBeInTheDocument();
    expect(screen.getAllByTestId('role-badge')).toHaveLength(1);
    expect(screen.getByTestId('role-badge')).toHaveTextContent('UpperClutch');

    rerender(
      <ThemeProvider>
        <AppHeader user={adminUser} storage={storage} showUpload={false} />
      </ThemeProvider>,
    );
    expect(screen.getByRole('link', { name: /Arquivo/ })).toHaveAttribute('href', '/arquivo');
    expect(screen.getAllByTestId('role-badge')).toHaveLength(1);
    expect(screen.getByTestId('role-badge')).toHaveTextContent('Jorge');
  });

  it('desabilita upload quando o teto está cheio', async () => {
    const onUploadClick = vi.fn();
    render(
      <ThemeProvider>
        <AppHeader
          user={memberUser}
          storage={{ ...storage, full: true, warning: true }}
          onUploadClick={onUploadClick}
          showUpload
        />
      </ThemeProvider>,
    );
    const button = screen.getByRole('button', { name: /Enviar imagens/ });
    expect(button).toBeDisabled();
  });
});

describe('ThemeToggle', () => {
  it('alterna o tema, persiste a preferência e atualiza os atributos', () => {
    window.localStorage.removeItem('upper-moments-theme');
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    const toggle = screen.getByTestId('theme-toggle');
    expect(toggle).toHaveAttribute('aria-label', 'Ativar tema escuro');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-label', 'Ativar tema claro');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('upper-moments-theme')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.click(toggle);
    expect(window.localStorage.getItem('upper-moments-theme')).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
