import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { AppError } from '@/lib/http/errors';
import {
  ALLOWED_IMAGE_TYPES,
  detectImage,
  MAX_UPLOAD_BYTES,
  validateImage,
} from '@/lib/images/validation';
import { makeThumbnail, THUMBNAIL_MAX_SIDE } from '@/lib/images/thumbnail';

async function makeImage(format: 'jpeg' | 'png' | 'webp' | 'gif' | 'avif', width = 64, height = 48) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 30, g: 120, b: 220 } },
  })
    .toFormat(format)
    .toBuffer();
}

async function expectAppError(promise: Promise<unknown> | (() => unknown), code: string) {
  try {
    await (typeof promise === 'function' ? promise() : promise);
    throw new Error(`Esperava erro ${code}`);
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(code);
  }
}

describe('detectImage / validateImage', () => {
  it('detecta e valida JPEG, PNG, WebP, GIF e AVIF pelo conteúdo real', async () => {
    for (const format of ['jpeg', 'png', 'webp', 'gif', 'avif'] as const) {
      const buffer = await makeImage(format);
      const validated = await validateImage(buffer);
      const expected = ALLOWED_IMAGE_TYPES.find((type) => type.sharpFormats.includes(format));
      expect(validated.mime).toBe(expected?.mime);
      expect(validated.width).toBe(64);
      expect(validated.height).toBe(48);
    }
  });

  it('detecta assinatura mágica independentemente da extensão', async () => {
    const png = await makeImage('png');
    expect(detectImage(png)?.mime).toBe('image/png');
    expect(detectImage(Buffer.from('nao e imagem'))).toBeNull();
    expect(detectImage(Buffer.alloc(4))).toBeNull();
  });

  it('rejeita conteúdo que não corresponde ao MIME esperado', async () => {
    const png = await makeImage('png');
    await expectAppError(validateImage(png, { expectedMime: 'image/jpeg' }), 'INVALID_FILE_TYPE');
  });

  it('rejeita buffer vazio, texto e imagem corrompida', async () => {
    await expectAppError(validateImage(new Uint8Array()), 'INVALID_FILE_TYPE');
    await expectAppError(validateImage(Buffer.from('hello world')), 'INVALID_FILE_TYPE');
    const jpeg = await makeImage('jpeg');
    const truncated = jpeg.subarray(0, Math.floor(jpeg.length / 2));
    await expectAppError(validateImage(truncated), 'INVALID_FILE_TYPE');
  });

  it('aplica limite de 1 MiB exato antes da validação de conteúdo', async () => {
    await expectAppError(
      validateImage(Buffer.alloc(MAX_UPLOAD_BYTES + 1), { maxBytes: MAX_UPLOAD_BYTES }),
      'FILE_TOO_LARGE',
    );
    // 1 MiB exatos passam do teste de tamanho e falham apenas por não ser imagem.
    await expectAppError(
      validateImage(Buffer.alloc(MAX_UPLOAD_BYTES), { maxBytes: MAX_UPLOAD_BYTES }),
      'INVALID_FILE_TYPE',
    );
  });
});

describe('makeThumbnail', () => {
  it('gera WebP com no máximo 512 px no maior lado sem ampliar', async () => {
    const large = await sharp({
      create: { width: 1600, height: 900, channels: 3, background: { r: 200, g: 40, b: 20 } },
    })
      .png()
      .toBuffer();
    const thumb = await makeThumbnail(large);
    expect(thumb.width).toBe(THUMBNAIL_MAX_SIDE);
    expect(thumb.height).toBe(288);
    expect(thumb.sizeBytes).toBe(thumb.buffer.byteLength);
    const meta = await sharp(thumb.buffer).metadata();
    expect(meta.format).toBe('webp');

    const small = await makeImage('png', 100, 80);
    const smallThumb = await makeThumbnail(small);
    expect(smallThumb.width).toBe(100);
    expect(smallThumb.height).toBe(80);
  });

  it('usa o primeiro quadro de GIF animado', async () => {
    const gif = await makeImage('gif', 120, 90);
    const thumb = await makeThumbnail(gif);
    const meta = await sharp(thumb.buffer, { animated: false }).metadata();
    expect(meta.format).toBe('webp');
    expect(thumb.width).toBe(120);
  });
});
