import { describe, expect, it } from 'vitest';
import {
  buildAktivitasListScope,
  buildPegawaiListScope,
  buildProyekListScope,
  buildRKAnggotaListScope,
  buildRKKetuaListScope,
  buildTimListScope,
} from '@/shared/utils/api-list-scope';
import { buildKegiatanScopeWhere } from '@/infrastructure/database/repositories/kegiatan-list-scope';

const adminSession = {
  user: {
    pegawai: { id: 'pegawai-admin', role: 'PPK', unitKerja: { id: 'unit-1' } },
  },
};

const atasanSession = {
  user: {
    pegawai: { id: 'pegawai-atasan', role: 'ATASAN', unitKerja: { id: 'unit-1' } },
  },
};

const pegawaiSession = {
  user: {
    pegawai: { id: 'pegawai-1', role: 'PEGAWAI', unitKerja: { id: 'unit-1' } },
  },
};

describe('api list scopes', () => {
  it('does not restrict admin project lists', () => {
    expect(buildProyekListScope(adminSession)).toEqual({});
  });

  it('scopes atasan project lists to their unit involvement', () => {
    expect(buildProyekListScope(atasanSession)).toEqual({
      OR: [
        { pics: { some: { pegawai: { unitKerjaId: 'unit-1' } } } },
        {
          rkKetua: {
            tim: {
              anggota: {
                some: { pegawai: { unitKerjaId: 'unit-1' }, deletedAt: null },
              },
            },
          },
        },
      ],
    });
  });

  it('scopes pegawai project lists to direct involvement', () => {
    expect(buildProyekListScope(pegawaiSession)).toEqual({
      OR: [
        { pics: { some: { pegawaiId: 'pegawai-1' } } },
        { rkAnggota: { some: { anggota: { some: { pegawaiId: 'pegawai-1', deletedAt: null } } } } },
        { rkKetua: { tim: { anggota: { some: { pegawaiId: 'pegawai-1', deletedAt: null } } } } },
      ],
    });
  });

  it('scopes dependent lists through their parent resources', () => {
    // Kegiatan scope kini di infra (domain object), harus ekuivalen dengan
    // proyek scope pegawai yang sama.
    expect(
      buildKegiatanScopeWhere({ pegawaiId: 'pegawai-1', role: 'PEGAWAI', unitKerjaId: 'unit-1' }),
    ).toEqual({
      proyek: buildProyekListScope(pegawaiSession),
    });
    expect(buildRKAnggotaListScope(pegawaiSession)).toEqual({
      OR: [
        { anggota: { some: { pegawaiId: 'pegawai-1', deletedAt: null } } },
        {
          proyek: {
            rkKetua: {
              tim: {
                anggota: {
                  some: { pegawaiId: 'pegawai-1', isKetua: true, deletedAt: null },
                },
              },
            },
          },
        },
      ],
    });
    expect(buildAktivitasListScope(pegawaiSession)).toEqual({
      rkAnggota: buildRKAnggotaListScope(pegawaiSession),
    });
    expect(buildRKKetuaListScope(pegawaiSession)).toEqual({
      tim: {
        anggota: {
          some: { pegawaiId: 'pegawai-1', deletedAt: null },
        },
      },
    });
    expect(buildTimListScope(pegawaiSession)).toEqual({
      anggota: {
        some: { pegawaiId: 'pegawai-1', deletedAt: null },
      },
    });
  });

  it('scopes atasan pegawai lists to their unit', () => {
    expect(buildPegawaiListScope(atasanSession)).toEqual({ unitKerjaId: 'unit-1' });
    expect(buildRKKetuaListScope(atasanSession)).toEqual({ tim: { unitKerjaId: 'unit-1' } });
    expect(buildTimListScope(atasanSession)).toEqual({ unitKerjaId: 'unit-1' });
    expect(buildPegawaiListScope(adminSession)).toEqual({});
  });
});
