import { describe, expect, it } from 'bun:test';
import { assertSeedTarget } from '../../../prisma/seeds/seed-guard';

const url = (name: string) => `postgresql://postgres:x@localhost:5432/${name}`;

describe('assertSeedTarget', () => {
  it('menolak NODE_ENV=production meski nama DB sah', () => {
    expect(() => assertSeedTarget(url('kinara'), 'production')).toThrow(/production/);
  });

  it('menolak DB di luar kinara, *_dev, *_test', () => {
    for (const name of ['kinara_prod', 'postgres', 'kinara_test_backup', 'Kinara_dev']) {
      expect(() => assertSeedTarget(url(name), 'development'), name).toThrow(/ditolak/);
    }
    expect(() => assertSeedTarget(undefined, 'development')).toThrow(/kosong/);
  });

  it('menerima kinara, *_dev, dan *_test', () => {
    for (const name of ['kinara', 'kinara_fitur_dev', 'kinara_main_test']) {
      expect(assertSeedTarget(url(name), 'development')).toBe(name);
    }
  });
});
