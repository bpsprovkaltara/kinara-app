/**
 * Skrip cutover RK Anggota hasil importer lama KIPAPP (spec M1 §4.5).
 *
 *   preflight — inventaris read-only, cetak JSON ke stdout (aman di database target)
 *   apply     — terapkan pemetaan yang SUDAH direview; satu transaksi per kelompok
 *
 * Pemakaian:
 *   pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts preflight > preflight.json
 *   pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts apply --raw <rawPayloadId> --mapping mapping.json --dry-run
 *   pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts apply --raw <rawPayloadId> --mapping mapping.json --confirm
 *
 * Format mapping.json: [{ "legacyRkAnggotaId": "...", "reuseFor": "<rkproyekid>" }]
 *   atau [{ "legacyRkAnggotaId": "...", "aktivitas": { "<aktivitasId>": "<rkproyekid>" } }]
 */

import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import {
  applyLegacyCutover,
  inventoryLegacyRk,
  type LegacyRkMapping,
} from '@/application/services/kipapp/kipapp-legacy-cutover';

const mappingSchema = z.array(
  z.object({
    legacyRkAnggotaId: z.string().min(1),
    reuseFor: z.string().min(1).optional(),
    aktivitas: z.record(z.string()).optional(),
  }),
);

function flag(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  return value?.startsWith('--') ? undefined : value;
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const command = process.argv[2];
    if (command === 'preflight') {
      console.log(JSON.stringify(await inventoryLegacyRk(prisma), null, 2));
      return;
    }
    if (command === 'apply') {
      const rawPayloadId = flag('--raw');
      const mappingPath = flag('--mapping');
      const dryRun = process.argv.includes('--dry-run');
      if (!rawPayloadId || !mappingPath) throw new Error('Wajib --raw <rawPayloadId> dan --mapping <file.json>');
      // Mutasi data domain hanya dengan konfirmasi eksplisit.
      if (!dryRun && !process.argv.includes('--confirm')) throw new Error('Tambahkan --dry-run untuk simulasi atau --confirm untuk menerapkan');
      const parsed = mappingSchema.safeParse(JSON.parse(readFileSync(mappingPath, 'utf8')));
      if (!parsed.success) {
        console.error(JSON.stringify(parsed.error.issues, null, 2));
        process.exit(1);
      }
      const mappings: LegacyRkMapping[] = parsed.data;
      const results = await applyLegacyCutover(prisma, { rawPayloadId, mappings, dryRun });
      console.log(JSON.stringify(results, null, 2));
      if (!dryRun && results.some((r) => r.status === 'APPLIED')) await invalidatePlanningViews();
      if (results.some((r) => r.status === 'FAILED')) process.exitCode = 1;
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
