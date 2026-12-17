/**
 * Validasi input `createSyncApiClient` sebelum menyentuh database (issue
 * #58 AC4 — gate coverage sync tim): nama kosong dan cakupan kosong harus
 * ditolak sebelum query apa pun, jadi diuji sebagai unit murni tanpa DB.
 */
import { describe, expect, it } from 'bun:test';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createSyncApiClient } from '@/application/services/sync-api/create-sync-api-client';

// Prisma tidak pernah dipanggil pada jalur validasi gagal — stub kosong aman.
const unusedPrisma = {} as PrismaClient;

describe('createSyncApiClient: validasi sebelum query', () => {
  it('menolak nama kosong atau hanya spasi', async () => {
    await expect(
      createSyncApiClient(unusedPrisma, { name: '   ', scopes: ['tim:read'] }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('menolak cakupan kosong', async () => {
    await expect(
      createSyncApiClient(unusedPrisma, { name: 'klien-uji', scopes: [] }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
