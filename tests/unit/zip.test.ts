import { describe, expect, it, vi } from 'vitest';

import { downloadImagesAsZip, uniqueZipName } from '@/lib/images/zip';

describe('uniqueZipName', () => {
  it('mantém nomes únicos sem diferenciar maiúsculas/minúsculas', () => {
    const used = new Set<string>();
    expect(uniqueZipName('Foto.JPG', used)).toBe('Foto.JPG');
    expect(uniqueZipName('foto.jpg', used)).toBe('foto (1).jpg');
    expect(uniqueZipName('FOTO.JPG', used)).toBe('FOTO (2).JPG');
    expect(uniqueZipName('outra.png', used)).toBe('outra.png');
  });

  it('preserva acentos e sanitiza nomes antes de deduplicar', () => {
    const used = new Set<string>();
    expect(uniqueZipName('praça/verão.png', used)).toBe('praça_verão.png');
    expect(uniqueZipName('praça_verão.png', used)).toBe('praça_verão (1).png');
  });

  it('trata nome sem extensão e fallback', () => {
    const used = new Set<string>();
    expect(uniqueZipName('', used)).toBe('imagem');
    expect(uniqueZipName('', used)).toBe('imagem (1)');
    expect(uniqueZipName('semext', used)).toBe('semext');
    expect(uniqueZipName('semext', used)).toBe('semext (1)');
  });
});

describe('downloadImagesAsZip', () => {
  it('não faz nada quando a lista está vazia', async () => {
    const fetchImpl = vi.fn();
    await downloadImagesAsZip([], { fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('propaga erro quando um download falha', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('erro', { status: 404 }));
    await expect(
      downloadImagesAsZip(
        [{ title: 'a.jpg', url: 'https://cdn.example/a.jpg' }],
        { fetchImpl: fetchImpl as unknown as typeof fetch },
      ),
    ).rejects.toThrow(/HTTP 404/);
  });

  it('monta o ZIP e dispara o download com o nome informado', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const fetchImpl = vi.fn().mockImplementation(async () => new Response('conteudo', { status: 200 }));

    await downloadImagesAsZip(
      [
        { title: 'a.jpg', url: 'https://cdn.example/a.jpg' },
        { title: 'A.jpg', url: 'https://cdn.example/b.jpg' },
      ],
      { fetchImpl: fetchImpl as unknown as typeof fetch, filename: 'fotos.zip' },
    );

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(anchorClick).toHaveBeenCalledTimes(1);
    anchorClick.mockRestore();
  });
});
