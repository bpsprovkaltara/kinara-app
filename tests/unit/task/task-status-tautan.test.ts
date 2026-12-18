import { describe, expect, it } from 'bun:test';
import { getStatusTautanBadge } from '@/presentation/components/task/task-status-tautan';

describe('getStatusTautanBadge', () => {
  it('label untuk keadaan non-normal', () => {
    expect(getStatusTautanBadge('BELUM_TERTAUT')?.label).toBe('Belum tertaut');
    expect(getStatusTautanBadge('PERLU_TAUTAN_ULANG')?.label).toBe('Perlu ditautkan ulang');
  });

  it('tanpa badge untuk aktivitas tertaut atau data lama tanpa field', () => {
    expect(getStatusTautanBadge('TERTAUT')).toBeNull();
    expect(getStatusTautanBadge(undefined)).toBeNull();
  });
});
