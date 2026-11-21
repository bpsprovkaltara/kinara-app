/**
 * Modul bersama skrip ops legacy keanggotaan tim: `check-anggota-status.ts`
 * (root) dan `scripts/fix-deleted-anggota.ts`.
 *
 * Keputusan (issue #58, ADR 0003 butir 7): riwayat keanggotaan TIDAK PERNAH
 * dihapus permanen maupun dipulihkan. Pegawai yang kembali ke tim mendapat
 * keanggotaan BARU lewat `PrismaAnggotaTimRepository.create` — pintu tulis
 * terdaftar yang mengunci tim, menulis lewat `team-membership-writer`, dan
 * mencatat entri TAMBAH feed changes Sync API dalam satu transaksi. Skrip ini
 * tidak menulis `anggotaTim` sendiri.
 *
 * Yang SENGAJA tidak dibawa ke keanggotaan baru (tidak ada tebakan):
 *   - `isKetua` selalu `false`; peran ketua/role pegawai diatur lewat alur
 *     ubah peran biasa;
 *   - `tanggalSelesai`/`deletedAt` baris lama tidak disentuh; `tanggalMulai`
 *     baru = hari ini pada zona waktu unit kerja tim (ADR 0003).
 *
 * Aman-secara-bawaan: tanpa `--confirm` rejoin hanya preflight (read-only),
 * targetnya SATU id keanggotaan eksplisit, dan tidak ada aksi massal.
 */
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  PegawaiTidakTersediaError,
  PrismaAnggotaTimRepository,
} from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { NotFoundError } from '@/core/errors/domain-error';

const CONFIRM_FLAG = '--confirm';
const LEGACY_ACTIONS = new Set(['restore', 'delete']);

interface HistoricalMembership {
  id: string;
  timId: string;
  timName: string;
  pegawaiId: string;
  pegawaiName: string;
  tanggalSelesai: Date | null;
}

export type RejoinPlan =
  | { status: 'READY'; historical: HistoricalMembership }
  | { status: 'TIDAK_DITEMUKAN' }
  | { status: 'SUDAH_AKTIF'; anggotaTimId: string }
  | { status: 'KONFLIK_AKTIF'; activeId: string }
  | { status: 'TIM_TIDAK_TERSEDIA' }
  | { status: 'PEGAWAI_TIDAK_TERSEDIA'; pegawaiStatus: string };

export type RejoinResult = Exclude<RejoinPlan, { status: 'READY' }> | { status: 'DIBUAT'; anggotaTimId: string };

/**
 * Preflight read-only: apakah keanggotaan `anggotaId` (riwayat) boleh dibuatkan
 * keanggotaan baru. Tidak menulis apa pun.
 */
export async function planRejoin(client: PrismaClient, anggotaId: string): Promise<RejoinPlan> {
  const target = await client.anggotaTim.findUnique({
    where: { id: anggotaId },
    include: {
      tim: { select: { name: true, deletedAt: true } },
      pegawai: { select: { namaLengkap: true, status: true, deletedAt: true } },
    },
  });
  if (!target) return { status: 'TIDAK_DITEMUKAN' };
  if (!target.deletedAt) return { status: 'SUDAH_AKTIF', anggotaTimId: target.id };
  if (target.tim.deletedAt) return { status: 'TIM_TIDAK_TERSEDIA' };
  if (target.pegawai.deletedAt || target.pegawai.status !== 'AKTIF') {
    return {
      status: 'PEGAWAI_TIDAK_TERSEDIA',
      pegawaiStatus: target.pegawai.deletedAt ? 'DIHAPUS' : target.pegawai.status,
    };
  }
  const active = await client.anggotaTim.findFirst({
    where: { timId: target.timId, pegawaiId: target.pegawaiId, deletedAt: null },
    select: { id: true },
  });
  if (active) return { status: 'KONFLIK_AKTIF', activeId: active.id };

  return {
    status: 'READY',
    historical: {
      id: target.id,
      timId: target.timId,
      timName: target.tim.name,
      pegawaiId: target.pegawaiId,
      pegawaiName: target.pegawai.namaLengkap,
      tanggalSelesai: target.tanggalSelesai,
    },
  };
}

/** Kode error Prisma untuk pelanggaran unique (partial unique index keanggotaan aktif). */
function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}

/**
 * Buat keanggotaan BARU bagi target riwayat setelah preflight lolos. Penulisan
 * seluruhnya lewat `PrismaAnggotaTimRepository.create` (satu transaksi dengan
 * entri TAMBAH). Balapan yang lolos preflight ditolak database/kunci tim dan
 * dipetakan ke status yang sama dengan preflight — tidak ada baris ganda.
 */
export async function applyRejoin(client: PrismaClient, anggotaId: string): Promise<RejoinResult> {
  const plan = await planRejoin(client, anggotaId);
  if (plan.status !== 'READY') return plan;

  try {
    const created = await new PrismaAnggotaTimRepository(client).create(
      { timId: plan.historical.timId, pegawaiId: plan.historical.pegawaiId, isKetua: false },
      { requireActivePegawai: true },
    );
    return { status: 'DIBUAT', anggotaTimId: created.id };
  } catch (error) {
    if (error instanceof NotFoundError) return { status: 'TIM_TIDAK_TERSEDIA' };
    if (error instanceof PegawaiTidakTersediaError) {
      return { status: 'PEGAWAI_TIDAK_TERSEDIA', pegawaiStatus: error.pegawaiStatus };
    }
    if (isUniqueViolation(error)) {
      const active = await client.anggotaTim.findFirst({
        where: { timId: plan.historical.timId, pegawaiId: plan.historical.pegawaiId, deletedAt: null },
        select: { id: true },
      });
      if (active) return { status: 'KONFLIK_AKTIF', activeId: active.id };
    }
    throw error;
  }
}

const dateOnly = (value: Date | null | undefined) => (value ? value.toISOString().slice(0, 10) : '-');

/** Cetak hasil rejoin; mengembalikan exit code (0 = berhasil atau no-op yang sah). */
function reportRejoin(result: RejoinResult): number {
  switch (result.status) {
    case 'DIBUAT':
      console.log(`✅ Keanggotaan baru dibuat: ${result.anggotaTimId} (isKetua=false; riwayat lama tidak diubah).`);
      return 0;
    case 'SUDAH_AKTIF':
      console.log(`ℹ️  ${result.anggotaTimId} sudah aktif — tidak ada yang dilakukan.`);
      return 0;
    case 'TIDAK_DITEMUKAN':
      console.error('❌ Keanggotaan dengan id itu tidak ditemukan.');
      return 1;
    case 'KONFLIK_AKTIF':
      console.error(`❌ Pegawai sudah punya keanggotaan aktif di tim ini (${result.activeId}); tidak ada yang ditulis.`);
      return 1;
    case 'TIM_TIDAK_TERSEDIA':
      console.error('❌ Tim sudah dihapus atau tidak tersedia; tidak ada yang ditulis.');
      return 1;
    case 'PEGAWAI_TIDAK_TERSEDIA':
      console.error(`❌ Pegawai berstatus ${result.pegawaiStatus} (bukan AKTIF); tidak ada yang ditulis.`);
      return 1;
  }
}

/** Preflight (tanpa `confirm`) atau terapkan (dengan `confirm`) rejoin untuk satu id. */
async function runRejoin(client: PrismaClient, anggotaId: string, confirm: boolean): Promise<number> {
  if (confirm) return reportRejoin(await applyRejoin(client, anggotaId));

  const plan = await planRejoin(client, anggotaId);
  if (plan.status !== 'READY') return reportRejoin(plan);
  const { historical } = plan;
  console.log('Preflight rejoin (read-only) — tidak ada yang ditulis.');
  console.log(
    `  Target riwayat : ${historical.id} — ${historical.pegawaiName} @ ${historical.timName} (selesai ${dateOnly(historical.tanggalSelesai)})`,
  );
  console.log('  Akan dibuat    : keanggotaan BARU (isKetua=false, sumber MANUAL, tanggalMulai hari ini zona unit kerja)');
  console.log('  Tidak dibawa   : peran ketua dan role pegawai; baris riwayat lama tidak diubah');
  console.log(`Tambahkan ${CONFIRM_FLAG} untuk menjalankan.`);
  return 0;
}

function refuseLegacy(action: string): number {
  console.error(`❌ Aksi "${action}" sudah dihapus: riwayat keanggotaan tidak dipulihkan dan tidak dihapus permanen.`);
  console.error('   Untuk pegawai yang kembali ke tim, buat keanggotaan baru dengan aksi "rejoin" (lihat bantuan).');
  return 1;
}

async function withPrisma(run: (client: PrismaClient) => Promise<number>): Promise<number> {
  const client = new PrismaClient();
  try {
    return await run(client);
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : error);
    return 1;
  } finally {
    await client.$disconnect();
  }
}

/** True bila `rest` kosong atau hanya `--confirm` sekali. */
const onlyConfirm = (rest: string[]) => rest.length === 0 || (rest.length === 1 && rest[0] === CONFIRM_FLAG);
const isTargetId = (value: string | undefined): value is string => !!value && !value.startsWith('-');

const FIX_USAGE = `Pemakaian: bun scripts/fix-deleted-anggota.ts [list]
           bun scripts/fix-deleted-anggota.ts rejoin <anggotaTimId> [${CONFIRM_FLAG}]
  list    daftar riwayat keanggotaan (read-only; bawaan)
  rejoin  buat keanggotaan BARU untuk satu id riwayat; tanpa ${CONFIRM_FLAG} hanya preflight`;

/** Titik masuk `scripts/fix-deleted-anggota.ts`. Mengembalikan exit code. */
export async function runFixDeletedAnggota(argv: string[]): Promise<number> {
  const [command = 'list', ...rest] = argv;
  if (LEGACY_ACTIONS.has(command)) return refuseLegacy(command);

  if (command === 'list' && rest.length === 0) {
    return withPrisma(async (client) => {
      const rows = await client.anggotaTim.findMany({
        where: { deletedAt: { not: null } },
        include: { tim: { select: { name: true } }, pegawai: { select: { namaLengkap: true } } },
        orderBy: { deletedAt: 'desc' },
      });
      console.log(`Riwayat keanggotaan (sudah berakhir): ${rows.length}`);
      rows.forEach((row, i) => {
        console.log(`${i + 1}. ${row.pegawai.namaLengkap} @ ${row.tim.name}`);
        console.log(`   ID: ${row.id}  selesai: ${dateOnly(row.tanggalSelesai)}`);
      });
      console.log(`Kembali ke tim: bun scripts/fix-deleted-anggota.ts rejoin <id> [${CONFIRM_FLAG}]`);
      return 0;
    });
  }

  const [anggotaId, ...flags] = rest;
  if (command === 'rejoin' && isTargetId(anggotaId) && onlyConfirm(flags)) {
    return withPrisma((client) => runRejoin(client, anggotaId, flags.length === 1));
  }

  console.error(FIX_USAGE);
  return 1;
}

const CHECK_USAGE = `Pemakaian: bun check-anggota-status.ts <anggotaTimId> [rejoin [${CONFIRM_FLAG}]]
  <id>                inspeksi satu keanggotaan (read-only)
  <id> rejoin         preflight: apakah boleh dibuatkan keanggotaan BARU
  <id> rejoin ${CONFIRM_FLAG} jalankan rejoin (hanya untuk id riwayat yang diperiksa)`;

/** Titik masuk `check-anggota-status.ts` (root). Mengembalikan exit code. */
export async function runCheckAnggotaStatus(argv: string[]): Promise<number> {
  const [anggotaId, action, ...flags] = argv;
  if (!isTargetId(anggotaId)) {
    console.error(CHECK_USAGE);
    return 1;
  }
  if (action && LEGACY_ACTIONS.has(action)) return refuseLegacy(action);

  if (action === undefined) {
    return withPrisma(async (client) => {
      const anggota = await client.anggotaTim.findUnique({
        where: { id: anggotaId },
        include: { tim: { select: { name: true } }, pegawai: { select: { namaLengkap: true } } },
      });
      if (!anggota) {
        console.error('❌ Keanggotaan tidak ditemukan.');
        return 1;
      }
      console.log(`Anggota : ${anggota.pegawai.namaLengkap} @ ${anggota.tim.name}`);
      console.log(`ID      : ${anggota.id}`);
      console.log(`Ketua   : ${anggota.isKetua}`);
      console.log(`Mulai   : ${dateOnly(anggota.tanggalMulai)}  Selesai: ${dateOnly(anggota.tanggalSelesai)}`);
      console.log(`Status  : ${anggota.deletedAt ? 'BERAKHIR (riwayat)' : 'AKTIF'}`);

      const semua = await client.anggotaTim.findMany({
        where: { timId: anggota.timId },
        include: { pegawai: { select: { namaLengkap: true } } },
        orderBy: { createdAt: 'asc' },
      });
      console.log(`Semua keanggotaan di tim "${anggota.tim.name}":`);
      semua.forEach((row, i) => {
        console.log(`${i + 1}. ${row.pegawai.namaLengkap} — ${row.deletedAt ? 'BERAKHIR' : 'AKTIF'}  (ID: ${row.id})`);
      });
      if (anggota.deletedAt) {
        console.log(`Kembali ke tim: bun check-anggota-status.ts ${anggota.id} rejoin [${CONFIRM_FLAG}]`);
      }
      return 0;
    });
  }

  if (action === 'rejoin' && onlyConfirm(flags)) {
    return withPrisma((client) => runRejoin(client, anggotaId, flags.length === 1));
  }

  console.error(CHECK_USAGE);
  return 1;
}
