import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { invoke, type RouteHandler } from '../../utils/route-harness';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { createSyncApiClient } from '@/application/services/sync-api/create-sync-api-client';
import { SYNC_API_SCOPE_TIM_READ } from '@/infrastructure/auth/sync-api-key';

const prisma = new PrismaClient();
let GET: RouteHandler;

beforeAll(async () => {
  ({ GET } = await import('@/app/api/v1/sync/tim/keanggotaan/snapshot/route'));
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('GET /api/v1/sync/tim/keanggotaan/snapshot', () => {
  it('menolak tanpa kunci, kunci salah, dicabut, kedaluwarsa (401) dan tanpa cakupan (403)', async () => {
    const none = await invoke(GET, { path: '/api/v1/sync/tim/keanggotaan/snapshot' });
    expect(none.status).toBe(401);

    const wrong = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/snapshot',
      headers: { authorization: 'Bearer knr_ffffffffffffffffffffffffffffffffffffffffffffffff' },
    });
    expect(wrong.status).toBe(401);

    const expired = await createSyncApiClient(prisma, {
      name: `exp-${Date.now()}`,
      scopes: [SYNC_API_SCOPE_TIM_READ],
      expiresAt: new Date(Date.now() - 1000),
    });
    const expiredRes = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/snapshot',
      headers: { authorization: `Bearer ${expired.plaintextKey}` },
    });
    expect(expiredRes.status).toBe(401);

    const revoked = await createSyncApiClient(prisma, {
      name: `rev-${Date.now()}`,
      scopes: [SYNC_API_SCOPE_TIM_READ],
    });
    await prisma.syncApiClient.update({ where: { id: revoked.id }, data: { revokedAt: new Date() } });
    const revokedRes = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/snapshot',
      headers: { authorization: `Bearer ${revoked.plaintextKey}` },
    });
    expect(revokedRes.status).toBe(401);

    const noscope = await createSyncApiClient(prisma, { name: `ns-${Date.now()}`, scopes: ['lain'] });
    const forbidden = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/snapshot',
      headers: { authorization: `Bearer ${noscope.plaintextKey}` },
    });
    expect(forbidden.status).toBe(403);
  });

  it('mengembalikan halaman keyset dengan NIP tanpa Menara dan cursor yang tetap', async () => {
    const unit = await createTestUnitKerja(prisma, { name: 'Unit Sync' });
    const tim = await createTestTim(prisma, { name: 'Tim Sync', unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, {
      namaLengkap: 'Pegawai Sync',
      unitKerjaId: unit.id,
      menaraPegawaiId: null,
    });
    await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'MANUAL' });
    const client = await createSyncApiClient(prisma, {
      name: `ok-${Date.now()}`,
      scopes: [SYNC_API_SCOPE_TIM_READ],
    });
    const first = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/snapshot?limit=1',
      headers: { authorization: `Bearer ${client.plaintextKey}` },
    });
    expect(first.status).toBe(200);
    expect(first.json.success).toBe(true);
    const data = first.json.data as {
      items: Array<{ pegawai: { nip: string; menaraPegawaiId: string | null } }>;
      snapshotCursor: string;
      hasMore: boolean;
    };
    expect(data.items[0]?.pegawai.nip).toBeTruthy();
    expect(data.items[0]?.pegawai.menaraPegawaiId).toBeNull();
    const second = await invoke(GET, {
      path: `/api/v1/sync/tim/keanggotaan/snapshot?limit=1&after=${data.items[0] ? first.json.data.items[0].id : ''}&snapshotCursor=${encodeURIComponent(data.snapshotCursor)}`,
      headers: { authorization: `Bearer ${client.plaintextKey}` },
    });
    expect(second.status).toBe(200);
    expect((second.json.data as { snapshotCursor: string }).snapshotCursor).toBe(data.snapshotCursor);
  });

  it('menolak nama klien duplikat', async () => {
    const name = `dup-${Date.now()}`;
    await createSyncApiClient(prisma, { name, scopes: [SYNC_API_SCOPE_TIM_READ] });
    await expect(createSyncApiClient(prisma, { name, scopes: [SYNC_API_SCOPE_TIM_READ] })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
  });

  it('tidak mengembalikan keanggotaan yang sudah dihapus, belum mulai, atau sudah selesai pada waktu snapshot', async () => {
    const unit = await createTestUnitKerja(prisma, { name: 'Unit Snapshot Filter' });
    const tim = await createTestTim(prisma, { name: 'Tim Snapshot Filter', unitKerjaId: unit.id });
    const nip = () => `19${randomUUID().replace(/-/g, '')}`.slice(0, 18);
    const active = await createTestPegawai(prisma, undefined, { namaLengkap: 'Aktif Snapshot', unitKerjaId: unit.id, nip: nip() });
    const deleted = await createTestPegawai(prisma, undefined, { namaLengkap: 'Deleted Snapshot', unitKerjaId: unit.id, nip: nip() });
    const future = await createTestPegawai(prisma, undefined, { namaLengkap: 'Future Snapshot', unitKerjaId: unit.id, nip: nip() });
    const ended = await createTestPegawai(prisma, undefined, { namaLengkap: 'Ended Snapshot', unitKerjaId: unit.id, nip: nip() });
    const [activeRow, deletedRow, futureRow, endedRow] = await Promise.all([
      addTeamMembership(prisma, { timId: tim.id, pegawaiId: active.id, sumber: 'MANUAL' }),
      addTeamMembership(prisma, { timId: tim.id, pegawaiId: deleted.id, sumber: 'MANUAL' }),
      addTeamMembership(prisma, { timId: tim.id, pegawaiId: future.id, sumber: 'MANUAL' }),
      addTeamMembership(prisma, { timId: tim.id, pegawaiId: ended.id, sumber: 'MANUAL' }),
    ]);
    const at = new Date();
    await prisma.anggotaTim.update({
      where: { id: deletedRow.id },
      data: { deletedAt: at, tanggalSelesai: new Date(at.getTime() - 86_400_000) },
    });
    await prisma.anggotaTim.update({
      where: { id: futureRow.id },
      data: { tanggalMulai: new Date(at.getTime() + 7 * 86_400_000) },
    });
    await prisma.anggotaTim.update({
      where: { id: endedRow.id },
      data: { deletedAt: at, tanggalSelesai: new Date(at.getTime() - 86_400_000) },
    });
    const { encodeSnapshotCursor } = await import('@/application/services/sync-api/tim-membership-snapshot');
    const client = await createSyncApiClient(prisma, {
      name: `filter-${Date.now()}`,
      scopes: [SYNC_API_SCOPE_TIM_READ],
    });
    const cursor = encodeURIComponent(encodeSnapshotCursor(at));
    const res = await invoke(GET, {
      path: `/api/v1/sync/tim/keanggotaan/snapshot?limit=50&snapshotCursor=${cursor}`,
      headers: { authorization: `Bearer ${client.plaintextKey}` },
    });
    expect(res.status).toBe(200);
    const ids = ((res.json.data as { items: Array<{ id: string }> }).items).map((item) => item.id);
    expect(ids).toContain(activeRow.id);
    expect(ids).not.toContain(deletedRow.id);
    expect(ids).not.toContain(futureRow.id);
    expect(ids).not.toContain(endedRow.id);
  });
});
