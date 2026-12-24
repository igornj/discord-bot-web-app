import type { StorageSnapshot } from '@/types/api';

export interface CapacityInput {
  usedBytes: number;
  limitBytes: number;
  warningPercent: number;
  averageImageBytes: number;
}

/**
 * Cálculo puro do estado do teto de armazenamento.
 * O uso vem do ledger + reservas (servidor); a média define a estimativa.
 */
export function calculateStorageStatus(input: CapacityInput): StorageSnapshot {
  const usedBytes = Math.max(0, Math.trunc(input.usedBytes));
  const limitBytes = Math.max(1, Math.trunc(input.limitBytes));
  const warningPercent = Math.min(100, Math.max(0, input.warningPercent));
  const averageImageBytes = Math.max(1, Math.trunc(input.averageImageBytes));

  const availableBytes = Math.max(0, limitBytes - usedBytes);
  const warning = usedBytes >= Math.floor((limitBytes * warningPercent) / 100);
  const full = usedBytes >= limitBytes;
  const estimatedRemainingImages = full ? 0 : Math.floor(availableBytes / averageImageBytes);

  return {
    usedBytes,
    limitBytes,
    warningPercent,
    warning,
    full,
    availableBytes,
    averageImageBytes,
    estimatedRemainingImages,
  };
}
