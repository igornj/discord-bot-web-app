import sharp from 'sharp';

export const THUMBNAIL_MAX_SIDE = 512;
export const THUMBNAIL_WEBP_QUALITY = 72;

export interface GeneratedThumbnail {
  buffer: Buffer;
  width: number;
  height: number;
  sizeBytes: number;
}

/**
 * Gera miniatura WebP com no máximo 512 px no maior lado, qualidade ~72.
 * Para GIF/WebP/AVIF animados, usa o primeiro quadro.
 */
export async function makeThumbnail(input: Uint8Array): Promise<GeneratedThumbnail> {
  const buf = Buffer.isBuffer(input)
    ? input
    : Buffer.from(input.buffer, input.byteOffset, input.byteLength);

  const { data, info } = await sharp(buf, {
    failOn: 'error',
    limitInputPixels: false,
    animated: false,
  })
    .rotate()
    .resize({
      width: THUMBNAIL_MAX_SIDE,
      height: THUMBNAIL_MAX_SIDE,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: THUMBNAIL_WEBP_QUALITY, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    width: info.width,
    height: info.height,
    sizeBytes: data.byteLength,
  };
}
