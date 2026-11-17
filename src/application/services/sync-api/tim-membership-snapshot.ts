/**
 * Modul: snapshot keanggotaan tim untuk Sync API.
 * Keyset per id; snapshotCursor halaman pertama dipertahankan sampai selesai.
 * Hanya keanggotaan yang aktif pada waktu snapshot (`at`): belum dihapus,
 * sudah mulai, dan belum selesai.
 */
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ValidationError } from '@/application/errors/ValidationError';
import {
  SyncTimMembershipItemSchema,
  type SyncTimMembershipSnapshot,
} from '@/shared/validations/sync-api.validation';

export function encodeSnapshotCursor(at: Date): string {
  return Buffer.from(JSON.stringify({ at: at.toISOString() }), 'utf8').toString('base64url');
}

export function decodeSnapshotCursor(value: string): Date {
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as { at?: string };
    const at = parsed.at ? new Date(parsed.at) : null;
    if (!at || Number.isNaN(at.getTime())) throw new Error('invalid');
    return at;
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
  const at = input.snapshotCursor ? decodeSnapshotCursor(input.snapshotCursor) : new Date();
  const snapshotCursor = encodeSnapshotCursor(at);
  const take = input.limit + 1;
  const rows = await prisma.anggotaTim.findMany({
    where: {
      createdAt: { lte: at },
      deletedAt: null,
      tanggalMulai: { lte: at },
      OR: [{ tanggalSelesai: null }, { tanggalSelesai: { gt: at } }],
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
  const items = page.map((row) =>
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
