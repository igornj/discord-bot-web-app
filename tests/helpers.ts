import type { GalleryImage } from '@/types/api';

export function validServerEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    DISCORD_BOT_TOKEN: 'bot-token',
    DISCORD_GUILD_ID: 'guild-1',
    DISCORD_MEMBER_ROLE_ID: 'role-member',
    DISCORD_ADMIN_ROLE_ID: 'role-admin',
    CRON_SECRET: 'cron-secret',
    ...overrides,
  };
}

export function makeGalleryImage(overrides: Partial<GalleryImage> = {}): GalleryImage {
  return {
    id: 'img-1',
    title: 'praia.jpg',
    uploaderName: 'Ana',
    isLegacy: false,
    isOwner: true,
    canDelete: true,
    mimeType: 'image/jpeg',
    sizeBytes: 120_000,
    width: 1200,
    height: 800,
    createdAt: '2026-01-10T12:00:00.000Z',
    finalizedAt: '2026-01-10T12:00:00.000Z',
    thumbnailUrl: 'https://cdn.example/thumb.webp',
    originalUrl: 'https://cdn.example/original.jpg',
    downloadUrl: '/api/images/img-1/download',
    ...overrides,
  };
}
