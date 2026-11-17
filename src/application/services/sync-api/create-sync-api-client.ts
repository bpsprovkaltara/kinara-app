/**
 * Modul: pembuatan klien Sync API. Kunci plaintext hanya dikembalikan di sini.
 */
import { Prisma } from '@/infrastructure/database/prisma/generated-client';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ConflictError } from '@/application/errors/ConflictError';
import { ValidationError } from '@/application/errors/ValidationError';
import { generateSyncApiKey, SYNC_API_SCOPE_TIM_READ } from '@/infrastructure/auth/sync-api-key';

export async function createSyncApiClient(
  prisma: PrismaClient,
  input: { name: string; scopes: string[]; expiresAt?: Date | null },
): Promise<{ id: string; name: string; scopes: string[]; plaintextKey: string; expiresAt: Date | null }> {
  const name = input.name.trim();
  if (!name) throw new ValidationError('Nama klien wajib diisi');
  if (!input.scopes.includes(SYNC_API_SCOPE_TIM_READ) && input.scopes.length === 0) {
    throw new ValidationError('Cakupan wajib diisi');
  }
  const key = generateSyncApiKey();
  try {
    const row = await prisma.syncApiClient.create({
      data: {
        name,
        scopes: input.scopes,
        keyHash: key.hash,
        keyPrefix: key.prefix,
        expiresAt: input.expiresAt ?? null,
      },
    });
    return { id: row.id, name: row.name, scopes: row.scopes, plaintextKey: key.plaintext, expiresAt: row.expiresAt };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictError(`Klien Sync API bernama "${name}" sudah ada`);
    }
    throw error;
  }
}
