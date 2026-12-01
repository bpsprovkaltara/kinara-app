/**
 * Modul: feed "changes" keanggotaan tim untuk Sync API (issue #56, #57).
 * Konsumen menarik hanya perubahan sejak cursor terakhirnya — tambah,
 * keluar, ubah peran (jalur manual dan impor KIPAPP tim_matriks), dan ubah
 * status masing-masing satu entri, dalam urutan commit (lihat
 * `tim-membership-change-writer.ts` untuk jaminan urutan kursor == urutan
 * commit).
 */
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ValidationError } from '@/application/errors/ValidationError';
import { readCurrentChangeCursor } from '@/application/services/sync-api/tim-membership-change-writer';
import { serializeTimSummary, TIM_SUMMARY_INCLUDE } from '@/application/services/sync-api/tim-summary';
import { decodeSnapshotCursor } from '@/application/services/sync-api/tim-membership-snapshot';
import {
  SyncTimMembershipChangeItemSchema,
  type SyncTimMembershipChangesPage,
} from '@/shared/validations/sync-api.validation';

export function encodeChangeCursor(value: bigint): string {
  return Buffer.from(JSON.stringify({ cursor: value.toString() }), 'utf8').toString('base64url');
}

export function decodeChangeCursor(value: string): bigint {
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as { cursor?: string };
    if (!parsed.cursor) throw new Error('invalid');
    return BigInt(parsed.cursor);
  } catch {
    throw new ValidationError('cursor tidak valid');
  }
}

/**
 * Tentukan titik awal (kursor "setelah") dari query: `cursor` halaman
 * berikutnya, atau `snapshotCursor` halaman pertama snapshot (issue #56
 * AC4 — "cursor snapshot bisa langsung dipakai sebagai titik awal changes
 * tanpa ada perubahan yang hilang"). `snapshotCursor` membawa
 * `changeCursor`: nilai kursor changes tertinggi yang sudah ter-commit pada
 * saat snapshot dihitung (lihat tim-membership-snapshot.ts) — bukan
 * timestamp `at` snapshot, supaya tidak rawan race antara mutasi yang
 * sedang berjalan dan waktu baca snapshot. Tanpa keduanya, mulai dari awal
 * (kursor 0) — menarik seluruh riwayat changes.
 */
function resolveStartCursor(input: { cursor?: string; snapshotCursor?: string }): bigint {
  if (input.cursor) return decodeChangeCursor(input.cursor);
  if (input.snapshotCursor) return decodeSnapshotCursor(input.snapshotCursor).changeCursor;
  return BigInt(0);
}

export async function listTimMembershipChanges(
  prisma: PrismaClient,
  input: { limit: number; cursor?: string; snapshotCursor?: string },
): Promise<SyncTimMembershipChangesPage> {
  const afterCursor = resolveStartCursor(input);

  // High-water mark aman (hanya nilai yang sudah commit) untuk menolak
  // cursor yang melampaui batas (issue #56 AC6).
  const currentMax = await readCurrentChangeCursor(prisma);
  if (afterCursor > currentMax) {
    throw new ValidationError('cursor melampaui batas perubahan yang tercatat');
  }

  const take = input.limit + 1;
  const rows = await prisma.syncTimMembershipChange.findMany({
    where: { cursor: { gt: afterCursor } },
    orderBy: { cursor: 'asc' },
    take,
  });
  const hasMore = rows.length > input.limit;
  const page = hasMore ? rows.slice(0, input.limit) : rows;

  // Entri tidak menyimpan identitas pegawai maupun ringkasan tim (kecuali TIM_DIUBAH/
  // TIM_DIHAPUS, yang membawa keadaan tim saat perubahan): lengkapi dengan keadaan terkini
  // supaya konsumen tidak perlu meminjam dari baris lain (issue #96).
  const states = page.map((row) => row.state as Record<string, unknown> & { tim?: unknown });
  const pegawaiIds = [...new Set(page.map((row) => row.pegawaiId))];
  const timIds = [...new Set(page.filter((_, i) => !states[i]!.tim).map((row) => row.timId))];
  const [pegawaiRows, timRows] = await Promise.all([
    prisma.pegawai.findMany({
      where: { id: { in: pegawaiIds } },
      select: { id: true, nip: true, menaraPegawaiId: true },
    }),
    // Tanpa filter deletedAt: tim yang sudah dihapus tetap harus bisa diringkas.
    prisma.tim.findMany({ where: { id: { in: timIds } }, include: TIM_SUMMARY_INCLUDE }),
  ]);
  const pegawaiById = new Map(pegawaiRows.map((p) => [p.id, p]));
  const timById = new Map(timRows.map((t) => [t.id, serializeTimSummary(t)]));

  const items = page.map((row, i) => {
    const pegawai = pegawaiById.get(row.pegawaiId);
    return SyncTimMembershipChangeItemSchema.parse({
      cursor: encodeChangeCursor(row.cursor),
      changeType: row.changeType,
      occurredAt: row.occurredAt.toISOString(),
      membership: {
        ...states[i],
        tim: states[i]!.tim ?? timById.get(row.timId),
        pegawai: { nip: pegawai?.nip, menaraPegawaiId: pegawai?.menaraPegawaiId ?? null },
      },
    });
  });

  const lastCursor = page.length > 0 ? page[page.length - 1]!.cursor : afterCursor;
  return {
    items,
    nextCursor: encodeChangeCursor(lastCursor),
    hasMore,
  };
}
