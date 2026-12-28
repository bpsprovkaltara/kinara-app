/**
 * Modul: Infrastructure: PrismaSearchRepository
 * Tanggung jawab: Implementasi ISearchRepository menggunakan Prisma —
 *   menjalankan 8 query paralel (proyek, kegiatan, rkAnggota, rkKetua, tim,
 *   pegawai, aktivitas, bahan) dengan scope otorisasi domain.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type {
  ISearchRepository,
  GlobalSearchParams,
  GlobalSearchResult,
} from '@/core/repositories/ISearchRepository';
import { buildProyekScopeWhere } from './proyek-list-scope';
import { buildKegiatanScopeWhere } from './kegiatan-list-scope';
import { buildRKAnggotaScopeWhere } from './rk-anggota-list-scope';
import { buildRKKetuaScopeWhere } from './rk-ketua-list-scope';
import { buildTimScopeWhere } from './tim-list-scope';
import { buildPegawaiScopeWhere } from './pegawai-list-scope';
import { buildAktivitasScopeWhere } from './aktivitas-list-scope';

/** Implementasi Prisma untuk pencarian global lintas domain. */
export class PrismaSearchRepository implements ISearchRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Menjalankan 8 query pencarian paralel sesuai scope otorisasi domain.
   * Query dan where-clause identik dengan route lama; hanya scope builder
   * diganti dari api-list-scope (berbasis session) ke builder infra domain.
   */
  async globalSearch({ q, limit, scope }: GlobalSearchParams): Promise<GlobalSearchResult> {
    const [proyek, kegiatan, rkAnggota, rkKetua, tim, pegawai, aktivitas, bahan] = await Promise.all([
      this.prisma.proyek.findMany({
        where: {
          AND: [
            {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { code: { contains: q, mode: 'insensitive' } },
              ],
              deletedAt: null,
            },
            buildProyekScopeWhere(scope),
          ],
        },
        take: limit,
        select: { id: true, name: true, code: true },
      }),
      this.prisma.kegiatan.findMany({
        where: {
          AND: [
            {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { code: { contains: q, mode: 'insensitive' } },
              ],
              deletedAt: null,
            },
            buildKegiatanScopeWhere(scope),
          ],
        },
        take: limit,
        select: { id: true, name: true, code: true },
      }),
      this.prisma.rKAnggota.findMany({
        where: {
          AND: [
            {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { code: { contains: q, mode: 'insensitive' } },
              ],
              deletedAt: null,
            },
            buildRKAnggotaScopeWhere(scope),
          ],
        },
        take: limit,
        select: { id: true, name: true, code: true },
      }),
      this.prisma.rKKetua.findMany({
        where: {
          AND: [
            {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { code: { contains: q, mode: 'insensitive' } },
              ],
              deletedAt: null,
            },
            buildRKKetuaScopeWhere(scope),
          ],
        },
        take: limit,
        select: { id: true, name: true, code: true },
      }),
      this.prisma.tim.findMany({
        where: {
          AND: [
            { name: { contains: q, mode: 'insensitive' }, deletedAt: null },
            buildTimScopeWhere(scope),
          ],
        },
        take: limit,
        select: { id: true, name: true },
      }),
      this.prisma.pegawai.findMany({
        where: {
          AND: [
            {
              OR: [
                { namaLengkap: { contains: q, mode: 'insensitive' } },
                { nip: { contains: q, mode: 'insensitive' } },
              ],
              deletedAt: null,
            },
            buildPegawaiScopeWhere(scope),
          ],
        },
        take: limit,
        select: { id: true, namaLengkap: true, nip: true, jabatan: true },
      }),
      this.prisma.aktivitas.findMany({
        where: {
          AND: [
            {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { code: { contains: q, mode: 'insensitive' } },
              ],
              deletedAt: null,
              // Search global hanya aktivitas tertaut (M2 §5.3); scope kini juga memuat baris belum tertaut.
              rkAnggotaId: { not: null },
            },
            buildAktivitasScopeWhere(scope),
          ],
        },
        take: limit,
        select: {
          id: true,
          name: true,
          code: true,
          status: true,
          pegawaiId: true,
          pegawai: { select: { namaLengkap: true } },
          rkAnggota: { select: { name: true } },
        },
      }),
      this.prisma.bahan.findMany({
        where: {
          deletedAt: null,
          // Sama dengan halaman /bahan: hanya bahan unit kerja pengguna (fail-closed tanpa unit).
          unitKerjaId: scope.unitKerjaId ?? '__no_unit_kerja__',
          AND: [
            {
              OR: [
                { judul: { contains: q, mode: 'insensitive' } },
                { deskripsi: { contains: q, mode: 'insensitive' } },
                { tags: { has: q.toLowerCase() } },
              ],
            },
            // UNIT terlihat semua anggota unit; PERSONAL hanya oleh pembuatnya.
            {
              OR: [
                { scope: 'UNIT' },
                { scope: 'PERSONAL', createdById: scope.pegawaiId },
              ],
            },
          ],
        },
        orderBy: { updatedAt: 'desc' },
        take: limit,
        select: { id: true, judul: true, url: true, filePath: true, tags: true },
      }),
    ]);

    return {
      proyek,
      kegiatan,
      rkAnggota,
      rkKetua,
      tim,
      // jabatan bisa null di DB — cast ke string agar cocok SearchPegawaiItem
      pegawai: pegawai.map((p) => ({
        ...p,
        jabatan: p.jabatan ?? '',
      })),
      aktivitas: aktivitas.map((a) => ({
        id: a.id,
        name: a.name,
        code: a.code,
        status: a.status as string,
        pegawaiId: a.pegawaiId,
        pegawaiNama: a.pegawai?.namaLengkap ?? null,
        rkAnggotaNama: a.rkAnggota?.name ?? null,
      })),
      bahan,
    };
  }
}
