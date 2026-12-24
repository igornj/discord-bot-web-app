import sharp from 'sharp';
import type { Metadata as SharpMetadata } from 'sharp';

import { AppError } from '@/lib/http/errors';

export const MAX_UPLOAD_BYTES = 1_048_576; // 1 MiB
export const THUMBNAIL_HEADROOM_BYTES = 102_400; // 0,1 MiB de folga para a miniatura

export interface ImageType {
  mime: string;
  ext: string;
  sharpFormats: readonly string[];
}

export const ALLOWED_IMAGE_TYPES: readonly ImageType[] = [
  { mime: 'image/jpeg', ext: 'jpg', sharpFormats: ['jpeg', 'jpg'] },
  { mime: 'image/png', ext: 'png', sharpFormats: ['png'] },
  { mime: 'image/webp', ext: 'webp', sharpFormats: ['webp'] },
  { mime: 'image/gif', ext: 'gif', sharpFormats: ['gif'] },
  { mime: 'image/avif', ext: 'avif', sharpFormats: ['heif', 'avif'] },
];

export const ALLOWED_MIME_TYPES = ALLOWED_IMAGE_TYPES.map((type) => type.mime);

export function getImageTypeByMime(mime: string): ImageType | null {
  return ALLOWED_IMAGE_TYPES.find((type) => type.mime === mime) ?? null;
}

export function getImageTypeByExtension(ext: string): ImageType | null {
  const normalized = ext.toLowerCase().replace(/^\./, '');
  return ALLOWED_IMAGE_TYPES.find((type) => type.ext === normalized) ?? null;
}

export function extensionFromPath(path: string): string {
  const lastSegment = path.split('/').pop() ?? path;
  const dot = lastSegment.lastIndexOf('.');
  if (dot <= 0) return '';
  return lastSegment.slice(dot + 1).toLowerCase();
}

function asBuffer(input: Uint8Array): Buffer {
  return Buffer.isBuffer(input)
    ? input
    : Buffer.from(input.buffer, input.byteOffset, input.byteLength);
}

/**
 * Detecta o formato pelo conteúdo real (assinatura mágica), não pela extensão
 * nem pelo Content-Type declarado.
 */
export function detectImage(input: Uint8Array): ImageType | null {
  const buf = asBuffer(input);
  if (buf.length < 8) return null;

  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return getImageTypeByMime('image/jpeg');
  }

  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return getImageTypeByMime('image/png');
  }

  const header6 = buf.toString('latin1', 0, 6);
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return getImageTypeByMime('image/gif');
  }

  if (
    buf.length >= 12 &&
    buf.toString('latin1', 0, 4) === 'RIFF' &&
    buf.toString('latin1', 8, 12) === 'WEBP'
  ) {
    return getImageTypeByMime('image/webp');
  }

  if (buf.length >= 12 && buf.toString('latin1', 4, 8) === 'ftyp') {
    let boxSize = buf.readUInt32BE(0);
    if (boxSize < 12) boxSize = Math.min(buf.length, 128);
    const end = Math.min(buf.length, boxSize, 128);
    const brands = buf.toString('latin1', 8, end);
    if (brands.includes('avif') || brands.includes('avis')) {
      return getImageTypeByMime('image/avif');
    }
  }

  return null;
}

export interface ValidatedImage {
  mime: string;
  ext: string;
  width: number;
  height: number;
  format: string;
}

export interface ValidateImageOptions {
  maxBytes?: number;
  expectedMime?: string;
}

/**
 * Valida tamanho (quando maxBytes informado), assinatura, coerência com o tipo
 * declarado e decodificação real com sharp.
 */
export async function validateImage(
  input: Uint8Array,
  options: ValidateImageOptions = {},
): Promise<ValidatedImage> {
  const buf = asBuffer(input);

  if (options.maxBytes !== undefined && buf.length > options.maxBytes) {
    throw new AppError('FILE_TOO_LARGE');
  }

  if (buf.length === 0) {
    throw new AppError('INVALID_FILE_TYPE', 'Arquivo vazio.');
  }

  const detected = detectImage(buf);
  if (!detected) {
    throw new AppError('INVALID_FILE_TYPE');
  }

  if (options.expectedMime && detected.mime !== options.expectedMime) {
    throw new AppError(
      'INVALID_FILE_TYPE',
      'O conteúdo do arquivo não corresponde ao tipo informado.',
    );
  }

  let metadata: SharpMetadata;
  try {
    metadata = await sharp(buf, {
      failOn: 'error',
      limitInputPixels: false,
      animated: false,
    }).metadata();
  } catch (error) {
    throw new AppError('INVALID_FILE_TYPE', 'Arquivo de imagem inválido ou corrompido.', {
      cause: error,
    });
  }

  if (!metadata.format || !detected.sharpFormats.includes(metadata.format)) {
    throw new AppError(
      'INVALID_FILE_TYPE',
      'O conteúdo do arquivo não corresponde a uma imagem suportada.',
    );
  }

  if (!metadata.width || !metadata.height) {
    throw new AppError('INVALID_FILE_TYPE', 'Não foi possível ler as dimensões da imagem.');
  }

  try {
    // Força a decodificação completa dos pixels (primeiro quadro em animações).
    await sharp(buf, {
      failOn: 'error',
      limitInputPixels: false,
      animated: false,
    }).stats();
  } catch (error) {
    throw new AppError('INVALID_FILE_TYPE', 'Arquivo de imagem inválido ou corrompido.', {
      cause: error,
    });
  }

  return {
    mime: detected.mime,
    ext: detected.ext,
    width: metadata.width,
    height: metadata.height,
    format: metadata.format,
  };
}
