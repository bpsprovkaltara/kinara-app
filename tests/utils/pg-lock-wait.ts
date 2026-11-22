/**
 * Helper uji konkurensi: menunggu STATE database, bukan tidur tetap
 * (TESTING.md §0 aturan 4). Dipakai uji dua koneksi yang perlu membuktikan
 * "transaksi B berhenti menunggu lock transaksi A" tanpa `sleep`.
 *
 * Suite integrasi berjalan berurutan (satu worker), jadi `pg_stat_activity`
 * pada database uji ini hanya berisi koneksi milik uji yang sedang berjalan.
 */
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

const POLL_INTERVAL_MS = 25;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Ada sedikitnya satu backend di database uji yang sedang menunggu lock. */
export async function hasLockWaiter(prisma: PrismaClient): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ waiting: bigint }[]>`
    SELECT count(*)::bigint AS waiting
    FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'
  `;
  return Number(rows[0]?.waiting ?? 0) > 0;
}

/**
 * Tunggu sampai `promise` selesai ATAU ada backend yang menunggu lock —
 * mana pun lebih dulu. Mengembalikan `'blocked'` bila sebuah transaksi
 * tertahan lock (promise belum selesai), `'settled'` bila promise sudah
 * selesai tanpa pernah tertahan. Melempar bila keduanya tidak terjadi dalam
 * `timeoutMs` (uji dianggap macet, bukan lolos diam-diam).
 */
export async function settledOrBlocked(
  prisma: PrismaClient,
  promise: Promise<unknown>,
  timeoutMs = 10_000,
): Promise<'settled' | 'blocked'> {
  let settled = false;
  void promise.then(
    () => { settled = true; },
    () => { settled = true; },
  );
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (settled) return 'settled';
    if (await hasLockWaiter(prisma)) return settled ? 'settled' : 'blocked';
    await wait(POLL_INTERVAL_MS);
  }
  throw new Error('settledOrBlocked: tidak selesai dan tidak ada lock waiter dalam batas waktu');
}

/** Gerbang manual: `open()` melepas semua yang menunggu `opened`. */
export function createGate() {
  let open: () => void = () => {};
  const opened = new Promise<void>((resolve) => { open = resolve; });
  return { opened, open };
}
