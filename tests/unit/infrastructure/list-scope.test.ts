/**
 * Tes ekuivalensi scope builder infra domain vs. logika api-list-scope lama.
 * Memastikan output where-clause identik setelah migrasi ke builder domain-scope.
 */

import { describe, expect, it } from 'bun:test';
import { buildProyekScopeWhere } from '@/infrastructure/database/repositories/proyek-list-scope';
import { buildRKAnggotaScopeWhere } from '@/infrastructure/database/repositories/rk-anggota-list-scope';
import { buildRKKetuaScopeWhere } from '@/infrastructure/database/repositories/rk-ketua-list-scope';
import { buildTimScopeWhere } from '@/infrastructure/database/repositories/tim-list-scope';
import { buildAktivitasScopeWhere, buildStatusTautanWhere } from '@/infrastructure/database/repositories/aktivitas-list-scope';
import { buildPegawaiScopeWhere } from '@/infrastructure/database/repositories/pegawai-list-scope';
import { buildKegiatanScopeWhere } from '@/infrastructure/database/repositories/kegiatan-list-scope';

const adminScope = { pegawaiId: 'pegawai-admin', role: 'KEPALA', unitKerjaId: 'unit-1' };
const legacyAtasanScope = { pegawaiId: 'pegawai-1', role: 'ATASAN', unitKerjaId: 'unit-1' };
const pegawaiScope = { pegawaiId: 'pegawai-1', role: 'PEGAWAI', unitKerjaId: 'unit-1' };

describe('api list scopes', () => {
  it('does not restrict admin project lists', () => {
    expect(buildProyekScopeWhere(adminScope)).toEqual({});
  });

  it('treats the removed ATASAN role like a regular pegawai (no unit-wide scope)', () => {
    expect(buildProyekScopeWhere(legacyAtasanScope)).toEqual(buildProyekScopeWhere(pegawaiScope));
    expect(buildKegiatanScopeWhere(legacyAtasanScope)).toEqual(buildKegiatanScopeWhere(pegawaiScope));
    expect(buildRKAnggotaScopeWhere(legacyAtasanScope)).toEqual(buildRKAnggotaScopeWhere(pegawaiScope));
  });

  it('scopes pegawai project lists to direct involvement', () => {
    expect(buildProyekScopeWhere(pegawaiScope)).toEqual({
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
    expect(buildKegiatanScopeWhere(pegawaiScope)).toEqual({
      proyek: buildProyekScopeWhere(pegawaiScope),
    });
    expect(buildRKAnggotaScopeWhere(pegawaiScope)).toEqual({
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
    expect(buildAktivitasScopeWhere(pegawaiScope)).toEqual({
      OR: [
        { rkAnggota: { is: buildRKAnggotaScopeWhere(pegawaiScope) } },
        {
          rkAnggotaId: null,
          OR: [
            { pegawaiId: 'pegawai-1' },
            {
              tautanRkSkp: { none: { deletedAt: null } },
              pegawai: {
                anggotaTim: {
                  some: {
                    deletedAt: null,
                    tim: {
                      deletedAt: null,
                      anggota: { some: { pegawaiId: 'pegawai-1', isKetua: true, deletedAt: null } },
                    },
                  },
                },
              },
            },
          ],
        },
      ],
    });
    expect(buildRKKetuaScopeWhere(pegawaiScope)).toEqual({
      tim: {
        anggota: {
          some: { pegawaiId: 'pegawai-1', deletedAt: null },
        },
      },
    });
    expect(buildTimScopeWhere(pegawaiScope)).toEqual({
      anggota: {
        some: { pegawaiId: 'pegawai-1', deletedAt: null },
      },
    });
  });

  it('gives the removed ATASAN role no unit-wide pegawai, RK Ketua or tim scope', () => {
    expect(buildPegawaiScopeWhere(legacyAtasanScope)).toEqual({ id: 'pegawai-1' });
    expect(buildRKKetuaScopeWhere(legacyAtasanScope)).toEqual(buildRKKetuaScopeWhere(pegawaiScope));
    expect(buildTimScopeWhere(legacyAtasanScope)).toEqual(buildTimScopeWhere(pegawaiScope));
    expect(buildPegawaiScopeWhere(adminScope)).toEqual({});
  });

  it('builds link-state filters for aktivitas', () => {
    expect(buildStatusTautanWhere(['BELUM_TERTAUT'])).toEqual({
      OR: [{ rkAnggotaId: null, tautanRkSkp: { none: { deletedAt: null } } }],
    });
    expect(buildStatusTautanWhere(['TERTAUT_RK_SKP'])).toEqual({
      OR: [{ rkAnggotaId: null, tautanRkSkp: { some: { deletedAt: null } } }],
    });
    expect(buildStatusTautanWhere(['TERTAUT', 'PERLU_TAUTAN_ULANG'])).toEqual({
      OR: [
        { rkAnggota: { is: { deletedAt: null } } },
        { rkAnggota: { is: { deletedAt: { not: null } } } },
      ],
    });
  });
});
