/**
 * Perintah: buat klien Sync API tim. Kunci tampil sekali.
 * bun run sync:create-client -- --name menara --scope tim:read
 */
import { prisma } from '@/infrastructure/database/prisma/client';
import { createSyncApiClient } from '@/application/services/sync-api/create-sync-api-client';
import { SYNC_API_SCOPE_TIM_READ } from '@/infrastructure/auth/sync-api-key';

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function main() {
  const name = arg('name');
  const scope = arg('scope') ?? SYNC_API_SCOPE_TIM_READ;
  if (!name) {
    console.error('Wajib: --name <nama-klien>');
    process.exit(1);
  }
  const created = await createSyncApiClient(prisma, { name, scopes: [scope] });
  console.log(`Klien ${created.name} (${created.id})`);
  console.log(`Cakupan: ${created.scopes.join(', ')}`);
  console.log('Kunci (hanya sekali):');
  console.log(created.plaintextKey);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Gagal membuat klien');
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
