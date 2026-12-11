/**
 * Modul: snapshot keanggotaan tim untuk Sync API.
 * Keyset per id; snapshotCursor halaman pertama dipertahankan sampai selesai.
 * Hanya keanggotaan yang aktif pada waktu snapshot (`at`): belum dihapus,
 * sudah mulai, dan belum selesai.
 */
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ValidationError } from '@/application/errors/ValidationError';
import { readCurrentChangeCursor } from '@/application/services/sync-api/tim-membership-change-writer';
import {
  SyncTimMembershipItemSchema,
  type SyncTimMembershipSnapshot,
} from '@/shared/validations/sync-api.validation';
import { DEFAULT_UNIT_KERJA_TIMEZONE, todayInTimezone } from '@/shared/utils/timezone';

const SATU_HARI_MS = 86_400_000;

/**
 * `changeCursor` (issue #56): nilai kursor feed changes yang sudah ter-commit
 * pada saat snapshot dihitung — dibawa serta agar `GET .../changes` bisa
 * dipakai mulai dari snapshot ini tanpa kehilangan perubahan (AC4), tanpa
 * rawan race timestamp (lihat `tim-membership-changes.ts`). Default `0`
 * untuk kompatibilitas mundur bila dipanggil tanpa argumen kedua.
 */
export function encodeSnapshotCursor(at: Date, changeCursor: bigint = BigInt(0)): string {
  return Buffer.from(
    JSON.stringify({ at: at.toISOString(), changeCursor: changeCursor.toString() }),
    'utf8',
  ).toString('base64url');
}

export function decodeSnapshotCursor(value: string): { at: Date; changeCursor: bigint } {
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as {
      at?: string;
      changeCursor?: string;
    };
    const at = parsed.at ? new Date(parsed.at) : null;
    if (!at || Number.isNaN(at.getTime())) throw new Error('invalid');
    const changeCursor = parsed.changeCursor ? BigInt(parsed.changeCursor) : BigInt(0);
    return { at, changeCursor };
  } catch {
    throw new ValidationError('snapshotCursor tidak valid');
  }
}

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export async function listTimMembershipSnapshot(
  prisma: PrismaClient,
  input: { limit: number; after?: string; snapshotCursor?: string },
): Promise<SyncTimMembershipSnapshot> {
  // Baca high-water mark changes SEBELUM query utama (issue #56 AC4): bila
  // ada mutasi yang commit di antara dua baca ini dan ikut masuk ke hasil
  // snapshot, changeCursor yang dicatat lebih rendah dari seharusnya hanya
  // membuat konsumen menerima perubahan itu dua kali lewat /changes nanti
  // (duplikat, aman) — bukan kehilangan perubahan. Baca di urutan sebaliknya
  // bisa membuat konsumen MELEWATKAN perubahan (tidak aman).
  const { at, changeCursor } = input.snapshotCursor
    ? decodeSnapshotCursor(input.snapshotCursor)
    : { at: new Date(), changeCursor: await readCurrentChangeCursor(prisma) };
  const snapshotCursor = encodeSnapshotCursor(at, changeCursor);
  const take = input.limit + 1;
  const rows = await prisma.anggotaTim.findMany({
    where: {
      createdAt: { lte: at },
      deletedAt: null,
      // tanggalMulai/tanggalSelesai adalah tanggal kalender di zona waktu unit
      // kerja tim (ADR 0003), disimpan 00:00Z. Batas DB dilonggarkan satu hari
      // agar mencakup semua zona; perbandingan tepat per tim ada di bawah.
      tanggalMulai: { lte: new Date(at.getTime() + SATU_HARI_MS) },
      OR: [{ tanggalSelesai: null }, { tanggalSelesai: { gt: new Date(at.getTime() - SATU_HARI_MS) } }],
      // Issue #58 AC2/AC41 (review independen): tim yang sudah dihapus (soft
      // delete) menandai TIM_DIHAPUS untuk tiap keanggotaannya di /changes,
      // tapi softDelete Tim TIDAK mengakhiri baris AnggotaTim itu sendiri
      // (lihat PrismaTimRepository.softDelete). Tanpa filter ini, snapshot
      // baru (dibuat SETELAH tim dihapus) tetap menyertakan keanggotaan itu
      // seolah timnya aktif — konsumen yang onboarding dari snapshot lalu
      // lanjut /changes dari cursor baseline-nya tidak akan pernah melihat
      // TIM_DIHAPUS (sudah terjadi SEBELUM cursor itu), sehingga salinannya
      // permanen keliru. Snapshot harus konsisten dengan /changes: tim
      // terhapus berarti keanggotaannya tidak lagi bagian dari keadaan "saat
      // ini" yang disnapshot.
      tim: { deletedAt: null },
      ...(input.after ? { id: { gt: input.after } } : {}),
    },
    orderBy: { id: 'asc' },
    take,
    include: {
      tim: { include: { unitKerja: true, periode: true } },
      pegawai: { select: { nip: true, menaraPegawaiId: true } },
    },
  });
  const hasMore = rows.length > input.limit;
  const page = hasMore ? rows.slice(0, input.limit) : rows;
  // Keyset tetap dihitung dari baris DB (nextAfterId), jadi halaman bisa
  // berisi kurang dari `limit` item saat baris di tepi tanggal tersaring.
  const aktif = page.filter((row) => {
    const hariIni = todayInTimezone(row.tim.unitKerja?.timezone ?? DEFAULT_UNIT_KERJA_TIMEZONE, at);
    return row.tanggalMulai <= hariIni && (row.tanggalSelesai === null || row.tanggalSelesai > hariIni);
  });
  const items = aktif.map((row) =>
    SyncTimMembershipItemSchema.parse({
      id: row.id,
      timId: row.timId,
      pegawaiId: row.pegawaiId,
      isKetua: row.isKetua,
      tanggalMulai: iso(row.tanggalMulai)!,
      tanggalSelesai: iso(row.tanggalSelesai),
      sumber: row.sumber,
      status: row.status,
      catatan: row.catatan,
      deletedAt: iso(row.deletedAt),
      tim: {
        id: row.tim.id,
        name: row.tim.name,
        unitKerja: row.tim.unitKerja
          ? { id: row.tim.unitKerja.id, name: row.tim.unitKerja.name, code: row.tim.unitKerja.code }
          : null,
        periode: row.tim.periode
          ? { id: row.tim.periode.id, name: row.tim.periode.name, year: row.tim.periode.year }
          : null,
      },
      pegawai: {
        nip: row.pegawai.nip,
        menaraPegawaiId: row.pegawai.menaraPegawaiId,
      },
    }),
  );
  return {
    items,
    snapshotCursor,
    nextAfterId: hasMore ? page[page.length - 1]?.id ?? null : null,
    hasMore,
  };
}
