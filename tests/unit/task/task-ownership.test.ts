import { describe, expect, it } from 'bun:test';
import { shouldShowMineBadge } from '@/presentation/components/task/task-ownership';

describe('shouldShowMineBadge', () => {
  it('menampilkan badge Saya hanya untuk ketua tim pada aktivitas miliknya', () => {
    expect(shouldShowMineBadge({ isKetuaTim: true, isMine: true })).toBe(true);
  });

  it('menyembunyikan badge Saya untuk anggota biasa meskipun aktivitas miliknya', () => {
    expect(shouldShowMineBadge({ isKetuaTim: false, isMine: true })).toBe(false);
  });

  it('menyembunyikan badge Saya untuk aktivitas anggota lain', () => {
    expect(shouldShowMineBadge({ isKetuaTim: true, isMine: false })).toBe(false);
  });
});
