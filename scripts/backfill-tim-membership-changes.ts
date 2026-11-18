/**
 * Skrip satu kali: isi catatan perubahan keanggotaan tim bagi baris
 * AnggotaTim yang belum punya entri di feed changes Sync API (issue #57 AC4).
 * Aman dijalankan ulang — baris yang sudah punya entri dilewati (lihat
 * `tim-membership-change-backfill.ts`). Tidak pernah mencetak isi payload
 * sync atau kredensial; hanya ringkasan angka.
 *
 *   preflight — hitung baris yang AKAN diisi, tanpa menulis apa pun (aman di
 *               database target mana pun, termasuk produksi)
 *   apply     — tulis entri yang belum ada; wajib --confirm
 *
 * Pemakaian (script `package.json`, dijalankan via bun — AGENTS.md package manager):
 *   bun run sync:backfill-tim-changes preflight
 *   bun run sync:backfill-tim-changes apply --confirm
 */
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { backfillTimMembershipChanges } from '@/application/services/sync-api/tim-membership-change-backfill';

async function main() {
  const prisma = new PrismaClient();
  try {
    const command = process.argv[2];
    if (command === 'preflight') {
      const result = await backfillTimMembershipChanges(prisma, { dryRun: true });
      console.log(JSON.stringify(result));
      return;
    }
    if (command === 'apply') {
      // Mutasi data domain hanya dengan konfirmasi eksplisit, sama seperti
      // pola skrip cutover lain (scripts/kipapp-legacy-rk-cutover.ts).
      if (!process.argv.includes('--confirm')) {
        throw new Error('Tambahkan --confirm untuk benar-benar menulis entri');
      }
      const result = await backfillTimMembershipChanges(prisma);
      console.log(JSON.stringify(result));
      return;
    }
    throw new Error('Perintah: preflight | apply');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
