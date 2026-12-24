import { describe, expect, it } from 'vitest';

import { calculateStorageStatus } from '@/lib/storage/capacity';

describe('calculateStorageStatus', () => {
  const limit = 900 * 1024 * 1024;

  it('estado normal abaixo do aviso', () => {
    const status = calculateStorageStatus({
      usedBytes: 100,
      limitBytes: limit,
      warningPercent: 80,
      averageImageBytes: 1000,
    });
    expect(status.warning).toBe(false);
    expect(status.full).toBe(false);
    expect(status.availableBytes).toBe(limit - 100);
    expect(status.estimatedRemainingImages).toBe(Math.floor((limit - 100) / 1000));
  });

  it('dispara aviso em 80% e cheio em 100%', () => {
    const threshold = Math.floor((limit * 80) / 100);
    expect(
      calculateStorageStatus({
        usedBytes: threshold - 1,
        limitBytes: limit,
        warningPercent: 80,
        averageImageBytes: 524_288,
      }).warning,
    ).toBe(false);
    expect(
      calculateStorageStatus({
        usedBytes: threshold,
        limitBytes: limit,
        warningPercent: 80,
        averageImageBytes: 524_288,
      }).warning,
    ).toBe(true);

    const full = calculateStorageStatus({
      usedBytes: limit + 50,
      limitBytes: limit,
      warningPercent: 80,
      averageImageBytes: 524_288,
    });
    expect(full.full).toBe(true);
    expect(full.availableBytes).toBe(0);
    expect(full.estimatedRemainingImages).toBe(0);
  });

  it('normaliza entradas negativas ou inválidas', () => {
    const status = calculateStorageStatus({
      usedBytes: -10,
      limitBytes: 0,
      warningPercent: 500,
      averageImageBytes: 0,
    });
    expect(status.usedBytes).toBe(0);
    expect(status.limitBytes).toBe(1);
    expect(status.warningPercent).toBe(100);
    expect(status.averageImageBytes).toBe(1);
    expect(status.warning).toBe(false);

    const full = calculateStorageStatus({
      usedBytes: 5,
      limitBytes: 0,
      warningPercent: 500,
      averageImageBytes: 0,
    });
    expect(full.warning).toBe(true);
    expect(full.full).toBe(true);
  });
});
