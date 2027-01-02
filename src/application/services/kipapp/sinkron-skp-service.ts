/**
 * Modul: Application service Sinkron SKP (spec #223).
 * Tanggung jawab: Menyimpan dan membaca SKP triwulan, RK, dan IKI milik pegawai yang sedang login.
 *
 * Keaslian payload dari peramban tidak bisa diperiksa. Karena itu service ini hanya menulis
 * `SkpPegawai`, `RkSkp`, `IkiSkp`, dan penanda resi kirim milik pemanggil; tim, keanggotaan, proyek, RK tim,
 * pegawai, dan unit kerja tidak boleh disentuh dari sini.
 */

import type { JenisRkSkp, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { AppError } from '@/application/errors/AppError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { err, ok, type Result } from '@/shared-kernel/result';
import type { SinkronSkpInput } from '@/shared/validations/kipapp-skp.validation';

export interface SkpSayaDto {
  id: string;
  kipappSkpId: string;
  triwulan: number;
  status: string;
  syncedAt: string;
  rk: Array<{
    id: string;
    kipappRkId: string;
    jenis: JenisRkSkp;
    nama: string;
    rkAtasan: string | null;
    namaTim: string | null;
    jumlahCapaian: number | null;
    /** `null` bila SKP ini disinkronkan sebelum Kinara membaca bukti dukungnya. */
    jumlahBuktiDukung: number | null;
    /** RK tim di Kinara yang dikonfirmasi sebagai pasangannya. */
    rkTim: { id: string; name: string } | null;
    iki: Array<{ id: string; teks: string }>;
  }>;
}

export interface SinkronSkpService {
  /** SKP satu pegawai. Route menentukan siapa yang boleh membacanya; saklar mengikuti pemilik SKP. */
  list(input: { pegawaiId: string; tahun: number }): Promise<Result<SkpSayaDto[], AppError>>;
  sync(input: SinkronSkpInput & { pegawaiId: string }): Promise<Result<SkpSayaDto[], AppError>>;
}

interface RowOwner {
  nip: string | null;
  nipBps: string | null;
}

/** Semua NIP yang ada di kedua sisi harus sama, dan minimal satu bisa dibandingkan. */
function isOwnRow(row: RowOwner, own: RowOwner): boolean {
  const pairs = [
    [row.nip, own.nip],
    [row.nipBps, own.nipBps],
  ].filter(([a, b]) => a && b);
  return pairs.length > 0 && pairs.every(([a, b]) => a === b);
}

export function createSinkronSkpService({
  prisma,
  isEnabled,
}: {
  prisma: PrismaClient;
  isEnabled: (nip: string) => boolean;
}): SinkronSkpService {
  async function resolveOwner(pegawaiId: string): Promise<Result<RowOwner, AppError>> {
    const pegawai = await prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { nip: true, nipBps: true },
    });
    if (!pegawai) return err(new NotFoundError('Pegawai tidak ditemukan'));
    if (!isEnabled(pegawai.nip)) {
      return err(new AuthorizationError('Sinkron SKP belum dibuka untuk akun ini.'));
    }
    return ok({
      nip: pegawai.nip.replace(/\s+/g, ''),
      nipBps: pegawai.nipBps?.replace(/\s+/g, '') || null,
    });
  }

  async function readSkp(pegawaiId: string, tahun: number): Promise<SkpSayaDto[]> {
    const rows = await prisma.skpPegawai.findMany({
      where: { pegawaiId, tahun, deletedAt: null },
      orderBy: [{ triwulan: 'asc' }, { kipappSkpId: 'asc' }],
      select: {
        id: true,
        kipappSkpId: true,
        triwulan: true,
        status: true,
        syncedAt: true,
        rk: {
          where: { deletedAt: null },
          orderBy: [{ jenis: 'asc' }, { kipappRkId: 'asc' }],
          select: {
            id: true,
            kipappRkId: true,
            jenis: true,
            nama: true,
            rkAtasan: true,
            namaTim: true,
            jumlahCapaian: true,
            jumlahBuktiDukung: true,
            rkAnggota: { select: { id: true, name: true } },
            iki: {
              where: { deletedAt: null },
              orderBy: { kipappIkiId: 'asc' },
              select: { id: true, teks: true },
            },
          },
        },
      },
    });
    return rows.map((row) => ({
      ...row,
      syncedAt: row.syncedAt.toISOString(),
      rk: row.rk.map(({ rkAnggota, ...rk }) => ({ ...rk, rkTim: rkAnggota })),
    }));
  }

  return {
    async list({ pegawaiId, tahun }) {
      const owner = await resolveOwner(pegawaiId);
      if (!owner.ok) return owner;
      return ok(await readSkp(pegawaiId, tahun));
    },

    async sync({ pegawaiId, tahun, skp: rows }) {
      const owner = await resolveOwner(pegawaiId);
      if (!owner.ok) return owner;
      if (!rows.flatMap((skp) => [skp, ...skp.rk]).every((row) => isOwnRow(row, owner.value))) {
        return err(
          new AuthorizationError('SKP dari KIPAPP memuat NIP yang bukan milik Anda. Tidak ada yang disimpan.'),
        );
      }

      await prisma.$transaction(
        async (tx) => {
          // Dua tab yang sinkron bersamaan tidak boleh saling mengarsipkan baris.
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`sinkron-skp:${pegawaiId}`}, 0))`;
          const syncedAt = new Date();
          const archived = { deletedAt: syncedAt };

          for (const row of rows) {
            const skpData = { tahun, triwulan: row.triwulan, status: row.status, syncedAt, deletedAt: null };
            const skp = await tx.skpPegawai.upsert({
              where: { pegawaiId_kipappSkpId: { pegawaiId, kipappSkpId: row.skpId } },
              create: { pegawaiId, kipappSkpId: row.skpId, ...skpData },
              update: skpData,
              select: { id: true },
            });

            for (const rkRow of row.rk) {
              const rkData = {
                jenis: rkRow.jenis,
                nama: rkRow.nama,
                rkAtasan: rkRow.rkAtasan,
                kipappTimId: rkRow.kipappTimId,
                namaTim: rkRow.namaTim,
                jumlahCapaian: rkRow.jumlahCapaian,
                jumlahBuktiDukung: rkRow.jumlahBuktiDukung,
                deletedAt: null,
              };
              const rk = await tx.rkSkp.upsert({
                where: { skpPegawaiId_kipappRkId: { skpPegawaiId: skp.id, kipappRkId: rkRow.rkId } },
                create: { skpPegawaiId: skp.id, kipappRkId: rkRow.rkId, ...rkData },
                update: rkData,
                select: { id: true },
              });

              for (const { ikiId, teks } of rkRow.iki) {
                await tx.ikiSkp.upsert({
                  where: { rkSkpId_kipappIkiId: { rkSkpId: rk.id, kipappIkiId: ikiId } },
                  create: { rkSkpId: rk.id, kipappIkiId: ikiId, teks },
                  update: { teks, deletedAt: null },
                });
              }
              await tx.ikiSkp.updateMany({
                where: { rkSkpId: rk.id, deletedAt: null, kipappIkiId: { notIn: rkRow.iki.map((iki) => iki.ikiId) } },
                data: archived,
              });
            }
            await tx.rkSkp.updateMany({
              where: { skpPegawaiId: skp.id, deletedAt: null, kipappRkId: { notIn: row.rk.map((rk) => rk.rkId) } },
              // Pasangan dilepas supaya RK pengganti di SKP ini bisa dipasangkan dengan RK tim yang sama.
              data: { ...archived, rkAnggotaId: null },
            });
            const resi = { pegawaiId, deletedAt: null, rkSkp: { skpPegawaiId: skp.id } };
            await tx.kipappPelaksanaanReceipt.updateMany({
              where: { ...resi, externalId: { in: row.pelaksanaanDikirim } },
              data: { dikirimDinilai: true },
            });
            // SKP yang dikembalikan penilai membuat Pelaksanaannya bisa diubah lagi.
            await tx.kipappPelaksanaanReceipt.updateMany({
              where: { ...resi, dikirimDinilai: true, externalId: { notIn: row.pelaksanaanDikirim } },
              data: { dikirimDinilai: false },
            });
          }
          await tx.skpPegawai.updateMany({
            where: { pegawaiId, tahun, deletedAt: null, kipappSkpId: { notIn: rows.map((row) => row.skpId) } },
            data: archived,
          });
        },
        // Satu tahun SKP bisa ratusan upsert; batas bawaan 5 detik terlalu ketat untuk server yang sibuk.
        { timeout: 30_000 },
      );

      return ok(await readSkp(pegawaiId, tahun));
    },
  };
}
