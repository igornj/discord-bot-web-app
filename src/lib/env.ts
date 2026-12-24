import { z } from 'zod';

const numericString = (fallback: number, min = 0) =>
  z
    .string()
    .optional()
    .transform((value) => (value === undefined || value === '' ? fallback : Number(value)))
    .pipe(z.number().int().min(min));

export const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_ORIGINALS_BUCKET: z.string().min(1).default('upperbase'),
  SUPABASE_STAGING_BUCKET: z.string().min(1).default('upperbase-staging'),
  SUPABASE_THUMBNAILS_BUCKET: z.string().min(1).default('upperbase-thumbnails'),
  SUPABASE_ARCHIVE_BUCKET: z.string().min(1).default('upperarchive'),
  DISCORD_BOT_TOKEN: z.string().min(1),
  DISCORD_GUILD_ID: z.string().min(1),
  DISCORD_MEMBER_ROLE_ID: z.string().min(1),
  DISCORD_ADMIN_ROLE_ID: z.string().min(1),
  CRON_SECRET: z.string().min(1),
  STORAGE_LIMIT_BYTES: numericString(943718400, 1),
  STORAGE_WARNING_PERCENT: numericString(80, 0),
  PLANNING_AVERAGE_BYTES: numericString(524288, 1),
  UPLOAD_RESERVATION_TTL_SECONDS: numericString(900, 1),
  FINALIZING_GRACE_SECONDS: numericString(1800, 1),
  ORPHAN_GRACE_SECONDS: numericString(3600, 1),
});

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type PublicEnv = z.infer<typeof publicEnvSchema>;

export class EnvValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Variáveis de ambiente inválidas: ${issues.join('; ')}`);
    this.name = 'EnvValidationError';
  }
}

function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
}

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(raw);
  if (!result.success) {
    throw new EnvValidationError(formatIssues(result.error));
  }
  return result.data;
}

export function parsePublicEnv(raw: Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse(raw);
  if (!result.success) {
    throw new EnvValidationError(formatIssues(result.error));
  }
  return result.data;
}

let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (!cachedServerEnv) {
    cachedServerEnv = parseServerEnv(process.env);
  }
  return cachedServerEnv;
}

export function getPublicEnv(): PublicEnv {
  // Referências literais necessárias para o Next inlinar as variáveis no bundle do cliente.
  return parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  });
}

export function resetEnvCacheForTests(): void {
  cachedServerEnv = null;
}
