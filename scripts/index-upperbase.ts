import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { createClient } from '@supabase/supabase-js';

import { makeThumbnail } from '@/lib/images/thumbnail';
import { sanitizeTitle } from '@/lib/images/title';
import { validateImage } from '@/lib/images/validation';
import { listAllBucketObjects, upsertLedgerEntry } from '@/lib/storage/ledger';
import type { Database, ImageRow, StorageObjectRow } from '@/lib/supabase/database.types';

import { loadLocalEnvFiles } from './load-env';

const DEFAULT_REPORT_PATH = 'upperbase-index-report.json';
const DEFAULT_BATCH_SIZE = 25;

interface IndexReportItem {
  key: string;
  status: 'indexed' | 'skipped' | 'invalid';
  reason?: string;
  imageId?: string;
  sizeBytes: number;
  mimeType?: string;
  width?: number;
  height?: number;
  thumbSizeBytes?: number;
}

interface IndexReport {
  generatedAt: string;
  bucket: string;
  thumbnailsBucket: string;
  dryRun: boolean;
  totalObjects: number;
  totalBytes: number;
  averageBytes: number;
  processedThisRun: number;
  indexed: number;
  skipped: number;
  invalid: number;
  invalidKeys: string[];
  items: IndexReportItem[];
}

interface CliOptions {
  batchSize: number;
  limit: number | null;
  dryRun: boolean;
  reportPath: string;
}

function parseArgs(argv: string[]): CliOptions {
  let batchSize = DEFAULT_BATCH_SIZE;
  let limit: number | null = null;
  let dryRun = false;
  let reportPath = DEFAULT_REPORT_PATH;

  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--batch-size=')) {
      const value = Number(arg.slice('--batch-size='.length));
      if (Number.isInteger(value) && value > 0) batchSize = value;
    } else if (arg.startsWith('--limit=')) {
      const value = Number(arg.slice('--limit='.length));
      if (Number.isInteger(value) && value > 0) limit = value;
    } else if (arg.startsWith('--report=')) {
      reportPath = arg.slice('--report='.length) || DEFAULT_REPORT_PATH;
    }
  }

  return { batchSize, limit, dryRun, reportPath };
}

function thumbnailPathForKey(legacyKey: string): string {
  const hash = createHash('sha256').update(legacyKey, 'utf8').digest('hex');
  return `${hash}.webp`;
}

function basename(key: string): string {
  const segment = key.split('/').pop() ?? key;
  return segment || key;
}

function reasonFromError(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = String((error as { code?: unknown }).code);
    const message = 'message' in error ? String((error as { message?: unknown }).message ?? '') : '';
    return message ? `${code}: ${message}` : code;
  }
  return error instanceof Error ? error.message : String(error);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  loadLocalEnvFiles();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      'Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env (ou no ambiente).',
    );
  }

  const originalBucket = process.env.SUPABASE_ORIGINALS_BUCKET || 'upperbase';
  const thumbnailsBucket = process.env.SUPABASE_THUMBNAILS_BUCKET || 'upperbase-thumbnails';

  const supabase = createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  console.log(`Listando objetos de "${originalBucket}"…`);
  const objects = await listAllBucketObjects(supabase, originalBucket);
  const totalBytes = objects.reduce((sum, object) => sum + object.sizeBytes, 0);
  const averageBytes = objects.length === 0 ? 0 : Math.round(totalBytes / objects.length);
  console.log(`Encontrados ${objects.length} objetos (${totalBytes} bytes).`);

  const { data: existingImagesData, error: imagesError } = await supabase
    .from('images')
    .select('*')
    .eq('source', 'legacy_upperbase');
  if (imagesError) {
    throw new Error(`Falha ao ler imagens legadas: ${imagesError.message}`);
  }
  const existingByLegacyKey = new Map<string, ImageRow>();
  for (const row of (existingImagesData ?? []) as ImageRow[]) {
    if (row.legacy_key) existingByLegacyKey.set(row.legacy_key, row);
  }

  const { data: ledgerData, error: ledgerError } = await supabase
    .from('storage_objects')
    .select('*')
    .eq('bucket', originalBucket as StorageObjectRow['bucket']);
  if (ledgerError) {
    throw new Error(`Falha ao ler ledger: ${ledgerError.message}`);
  }
  const ledgerByPath = new Map<string, StorageObjectRow>();
  for (const row of (ledgerData ?? []) as StorageObjectRow[]) {
    ledgerByPath.set(row.object_path, row);
  }

  const items: IndexReportItem[] = [];
  let indexed = 0;
  let skipped = 0;
  let invalid = 0;
  let processedThisRun = 0;

  const candidates = options.limit === null ? objects : objects.slice(0, options.limit);

  for (let batchStart = 0; batchStart < candidates.length; batchStart += options.batchSize) {
    const batch = candidates.slice(batchStart, batchStart + options.batchSize);

    for (const object of batch) {
      processedThisRun += 1;
      const key = object.path;
      const existingImage = existingByLegacyKey.get(key);
      const existingLedger = ledgerByPath.get(key);

      // Retomada: imagem já indexada e disponível não é alterada.
      if (existingImage) {
        if (existingImage.status !== 'available') {
          skipped += 1;
          items.push({
            key,
            status: 'skipped',
            reason: `imagem existente com status ${existingImage.status}`,
            imageId: existingImage.id,
            sizeBytes: object.sizeBytes,
          });
          continue;
        }

        if (!options.dryRun) {
          const originalSize = Number(existingImage.size_bytes) || object.sizeBytes;
          await upsertLedgerEntry(supabase, {
            bucket: originalBucket,
            objectPath: key,
            kind: 'original',
            sizeBytes: originalSize,
            imageId: existingImage.id,
            legacyKey: key,
          });
          if (existingImage.thumb_path) {
            await upsertLedgerEntry(supabase, {
              bucket: thumbnailsBucket,
              objectPath: existingImage.thumb_path,
              kind: 'thumbnail',
              sizeBytes: Number(existingImage.thumb_size_bytes ?? 0),
              imageId: existingImage.id,
              legacyKey: key,
            });
          }
        }

        skipped += 1;
        items.push({
          key,
          status: 'skipped',
          reason: 'já indexado',
          imageId: existingImage.id,
          sizeBytes: object.sizeBytes,
        });
        continue;
      }

      // Retomada de inválidos: objeto inalterado já registrado no ledger.
      if (
        existingLedger &&
        existingLedger.kind === 'legacy_unindexed' &&
        Number(existingLedger.size_bytes) === object.sizeBytes
      ) {
        skipped += 1;
        invalid += 1;
        items.push({
          key,
          status: 'skipped',
          reason: 'inválido já registrado no ledger',
          sizeBytes: object.sizeBytes,
        });
        continue;
      }

      const { data: blob, error: downloadError } = await supabase.storage
        .from(originalBucket)
        .download(key);
      if (downloadError || !blob) {
        const reason = downloadError?.message ?? 'download vazio';
        invalid += 1;
        if (!options.dryRun) {
          await upsertLedgerEntry(supabase, {
            bucket: originalBucket,
            objectPath: key,
            kind: 'legacy_unindexed',
            sizeBytes: object.sizeBytes,
            legacyKey: key,
          });
        }
        items.push({ key, status: 'invalid', reason, sizeBytes: object.sizeBytes });
        continue;
      }

      const buffer = Buffer.from(await blob.arrayBuffer());
      const sizeBytes = buffer.byteLength;
      const thumbPath = thumbnailPathForKey(key);

      let validated: Awaited<ReturnType<typeof validateImage>>;
      let thumbnail: Awaited<ReturnType<typeof makeThumbnail>>;
      try {
        validated = await validateImage(buffer);
        thumbnail = await makeThumbnail(buffer);
      } catch (error) {
        const reason = reasonFromError(error);
        invalid += 1;
        console.warn(`[inválido] ${key}: ${reason}`);

        if (!options.dryRun) {
          await supabase.storage.from(thumbnailsBucket).remove([thumbPath]);
          await upsertLedgerEntry(supabase, {
            bucket: originalBucket,
            objectPath: key,
            kind: 'legacy_unindexed',
            sizeBytes,
            legacyKey: key,
          });
        }
        items.push({
          key,
          status: 'invalid',
          reason,
          sizeBytes,
          mimeType: object.mimeType ?? undefined,
        });
        continue;
      }

      if (options.dryRun) {
        indexed += 1;
        items.push({
          key,
          status: 'indexed',
          reason: 'dry-run',
          sizeBytes,
          mimeType: validated.mime,
          width: validated.width,
          height: validated.height,
          thumbSizeBytes: thumbnail.sizeBytes,
        });
        continue;
      }

      const { error: thumbUploadError } = await supabase.storage
        .from(thumbnailsBucket)
        .upload(thumbPath, thumbnail.buffer, {
          contentType: 'image/webp',
          upsert: true,
        });
      if (thumbUploadError) {
        throw new Error(`Falha ao enviar miniatura de ${key}: ${thumbUploadError.message}`);
      }

      const createdAt =
        object.createdAt && !Number.isNaN(Date.parse(object.createdAt))
          ? object.createdAt
          : new Date().toISOString();
      const title = sanitizeTitle(basename(key));

      const { data: inserted, error: insertError } = await supabase
        .from('images')
        .insert({
          title,
          owner_auth_id: null,
          owner_discord_id: null,
          uploader_name: null,
          source: 'legacy_upperbase',
          legacy_key: key,
          storage_path: key,
          thumb_path: thumbPath,
          staging_path: null,
          mime_type: validated.mime,
          size_bytes: sizeBytes,
          thumb_size_bytes: thumbnail.sizeBytes,
          width: validated.width,
          height: validated.height,
          status: 'available',
          reserved_bytes: 0,
          expires_at: null,
          created_at: createdAt,
          finalized_at: createdAt,
          archived_at: null,
          archived_by_discord_id: null,
          archived_by_name: null,
        })
        .select('*')
        .single();

      if (insertError || !inserted) {
        await supabase.storage.from(thumbnailsBucket).remove([thumbPath]);
        await upsertLedgerEntry(supabase, {
          bucket: originalBucket,
          objectPath: key,
          kind: 'legacy_unindexed',
          sizeBytes,
          legacyKey: key,
        });
        throw new Error(
          `Falha ao inserir imagem de ${key}: ${insertError?.message ?? 'sem retorno'}`,
        );
      }

      const image = inserted as ImageRow;
      existingByLegacyKey.set(key, image);

      // Se o ledger falhar aqui, a próxima execução retoma pelo registro
      // `available` existente e apenas reconcilia as entradas do ledger.
      await upsertLedgerEntry(supabase, {
        bucket: originalBucket,
        objectPath: key,
        kind: 'original',
        sizeBytes,
        imageId: image.id,
        legacyKey: key,
      });
      await upsertLedgerEntry(supabase, {
        bucket: thumbnailsBucket,
        objectPath: thumbPath,
        kind: 'thumbnail',
        sizeBytes: thumbnail.sizeBytes,
        imageId: image.id,
        legacyKey: key,
      });

      indexed += 1;
      console.log(`[indexado] ${key} (${validated.mime}, ${sizeBytes} bytes)`);
      items.push({
        key,
        status: 'indexed',
        imageId: image.id,
        sizeBytes,
        mimeType: validated.mime,
        width: validated.width,
        height: validated.height,
        thumbSizeBytes: thumbnail.sizeBytes,
      });
    }

    if (batchStart + options.batchSize < candidates.length) {
      console.log(
        `Progresso: ${Math.min(batchStart + options.batchSize, candidates.length)}/${candidates.length} objetos verificados.`,
      );
    }
  }

  const report: IndexReport = {
    generatedAt: new Date().toISOString(),
    bucket: originalBucket,
    thumbnailsBucket,
    dryRun: options.dryRun,
    totalObjects: objects.length,
    totalBytes,
    averageBytes,
    processedThisRun,
    indexed,
    skipped,
    invalid,
    invalidKeys: items.filter((item) => item.status === 'invalid').map((item) => item.key),
    items,
  };

  const reportPath = path.resolve(process.cwd(), options.reportPath);
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  console.log('--- Resumo da indexação ---');
  console.log(`Objetos no bucket: ${objects.length} (${totalBytes} bytes)`);
  console.log(`Processados nesta execução: ${processedThisRun}`);
  console.log(`Indexados: ${indexed} | Ignorados: ${skipped} | Inválidos: ${invalid}`);
  console.log(`Relatório: ${reportPath}`);
  console.log('Nenhum original foi movido, copiado ou renomeado.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
