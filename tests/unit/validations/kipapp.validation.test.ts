import { describe, expect, it } from 'bun:test';
import {
  kipappImportSchema,
  proyekEntrySchema,
  rkProyekEntrySchema,
} from '@/shared/validations/kipapp.validation';

const baseRow = {
  rkproyekid: 9001, rktimid: '9002', anggotaid: 31, pegawaiid: '41', proyekid: '51',
  rkketuaid: '61', timkerjaid: 71, timkerjaidlevel2: '72', rencanakinerja: 'Menyusun publikasi',
  nipbaru: '199001012020011001', namapegawai: 'dibuang', isused: 0,
};

describe('kipappImportSchema', () => {
  it('menerima scope rk_proyek dengan payload array', () => {
    const parsed = kipappImportSchema.parse({ scope: 'rk_proyek', payload: [{}] });
    expect(parsed).toMatchObject({ scope: 'rk_proyek', source: 'manual' });
  });

  it('menolak payload kosong, bukan array, dan scope tak dikenal', () => {
    expect(kipappImportSchema.safeParse({ scope: 'proyek', payload: [] }).success).toBe(false);
    expect(kipappImportSchema.safeParse({ scope: 'proyek', payload: { a: 1 } }).success).toBe(false);
    expect(kipappImportSchema.safeParse({ scope: 'skp', payload: [{}] }).success).toBe(false);
  });
});

describe('rkProyekEntrySchema', () => {
  it('menormalisasi ID numerik ke string dan membuang key tak dikenal', () => {
    const row = rkProyekEntrySchema.parse(baseRow);
    expect(row).toMatchObject({ rkproyekid: '9001', anggotaid: '31', timkerjaid: '71', rktimid: '9002' });
    expect(row).not.toHaveProperty('namapegawai');
  });

  it('ID numerik dan string untuk RK sama menghasilkan nilai identik', () => {
    const a = rkProyekEntrySchema.parse(baseRow);
    const b = rkProyekEntrySchema.parse({ ...baseRow, rkproyekid: '9001', anggotaid: '31', timkerjaid: '71' });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('menerima rktimid dan timkerjaidlevel2 null atau hilang (level 2)', () => {
    const nulls = rkProyekEntrySchema.parse({ ...baseRow, rktimid: null, timkerjaidlevel2: null });
    expect(nulls.rktimid).toBeNull();
    expect(nulls.timkerjaidlevel2).toBeNull();
    const { rktimid: _r, timkerjaidlevel2: _t, ...missing } = baseRow;
    expect(rkProyekEntrySchema.parse(missing).rktimid).toBeNull();
  });

  it('menolak rkproyekid null, kosong, atau spasi', () => {
    for (const rkproyekid of [null, '', '   ', undefined]) {
      expect(rkProyekEntrySchema.safeParse({ ...baseRow, rkproyekid }).success).toBe(false);
    }
  });

  it('menolak rencanakinerja kosong dan proyekid hilang', () => {
    expect(rkProyekEntrySchema.safeParse({ ...baseRow, rencanakinerja: ' ' }).success).toBe(false);
    const { proyekid: _p, ...noProyek } = baseRow;
    expect(rkProyekEntrySchema.safeParse(noProyek).success).toBe(false);
  });
});

describe('proyekEntrySchema', () => {
  it('mempertahankan namatim dan rencanakinerjaketua', () => {
    const entry = proyekEntrySchema.parse({
      proyekid: 1, namaproyek: 'P', rkketuaid: 2, namatim: 'Tim Statistik', rencanakinerjaketua: 'RK Ketua',
    });
    expect(entry).toMatchObject({ namatim: 'Tim Statistik', rencanakinerjaketua: 'RK Ketua' });
  });
});
