import { downloadZip } from 'client-zip';

import { sanitizeTitle } from '@/lib/images/title';

/**
 * Garante nome único dentro do ZIP usando comparação case-insensitive.
 * Duplicados recebem sufixo determinístico antes da extensão: `foto (1).jpg`.
 */
export function uniqueZipName(title: string, usedNames: Set<string>): string {
  const sanitized = sanitizeTitle(title);
  const normalized = sanitized.toLowerCase();

  if (!usedNames.has(normalized)) {
    usedNames.add(normalized);
    return sanitized;
  }

  const lastDot = sanitized.lastIndexOf('.');
  let base = sanitized;
  let extension = '';
  if (lastDot > 0) {
    base = sanitized.slice(0, lastDot);
    extension = sanitized.slice(lastDot);
  }

  let counter = 1;
  for (;;) {
    const candidate = `${base} (${counter})${extension}`;
    const candidateKey = candidate.toLowerCase();
    if (!usedNames.has(candidateKey)) {
      usedNames.add(candidateKey);
      return candidate;
    }
    counter += 1;
  }
}

export interface ZipImageInput {
  title: string;
  url: string;
  lastModified?: string | null;
}

export interface DownloadImagesZipOptions {
  fetchImpl?: typeof fetch;
  filename?: string;
}

/**
 * Baixa as imagens selecionadas e monta o ZIP em streaming no navegador
 * (client-zip), sem passar pela função da Vercel.
 */
export async function downloadImagesAsZip(
  items: ZipImageInput[],
  options: DownloadImagesZipOptions = {},
): Promise<void> {
  if (items.length === 0) return;

  const fetchImpl = options.fetchImpl ?? fetch;
  const usedNames = new Set<string>();
  const orderedItems = items.map((item) => ({
    item,
    name: uniqueZipName(item.title, usedNames),
  }));

  const entries = async function* () {
    for (const { item, name } of orderedItems) {
      const response = await fetchImpl(item.url);
      if (!response.ok) {
        throw new Error(`Falha ao baixar ${item.title}: HTTP ${response.status}`);
      }
      yield {
        name,
        lastModified: item.lastModified ? new Date(item.lastModified) : new Date(),
        input: response,
      };
    }
  };

  const zipResponse = downloadZip(entries());
  const blob = await zipResponse.blob();
  triggerBlobDownload(blob, options.filename ?? 'upper-moments.zip');
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
