export type AccessRole = 'member' | 'admin';
export type RoleBadge = 'UpperClutch' | 'Jorge';

export interface GalleryImage {
  id: string;
  title: string;
  uploaderName: string | null;
  isLegacy: boolean;
  isOwner: boolean;
  canDelete: boolean;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  finalizedAt: string | null;
  thumbnailUrl: string;
  originalUrl: string;
  downloadUrl: string;
}

export interface GalleryListResponse {
  items: GalleryImage[];
  nextCursor: string | null;
}

export interface StorageSnapshot {
  usedBytes: number;
  limitBytes: number;
  warningPercent: number;
  warning: boolean;
  full: boolean;
  availableBytes: number;
  averageImageBytes: number;
  estimatedRemainingImages: number;
}

export interface MeUser {
  displayName: string;
  avatarUrl: string;
  role: AccessRole;
  badge: RoleBadge;
  permissions: {
    canDeleteAny: boolean;
    canAccessArchive: boolean;
  };
}

export interface MeResponse {
  user: MeUser;
  storage: StorageSnapshot;
}

export interface ArchivedImage {
  id: string;
  title: string;
  uploaderName: string | null;
  isLegacy: boolean;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  finalizedAt: string | null;
  archivedAt: string | null;
  archivedByName: string | null;
  archivedByDiscordId: string | null;
  previewUrl: string | null;
}

export interface ArchiveListResponse {
  items: ArchivedImage[];
  nextCursor: string | null;
  archiveBytes: number;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export interface UploadReserveResponse {
  image: {
    id: string;
    title: string;
    status: string;
  };
  upload: {
    bucket: string;
    path: string;
    token: string;
    signedUrl: string;
    expiresAt: string;
  };
}

export interface UploadCompleteResponse {
  image: GalleryImage;
}

export interface RestoreResponse {
  image: GalleryImage;
}

export interface PurgeResponse {
  ok: true;
  freedBytes: number;
}
