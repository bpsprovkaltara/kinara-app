import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { randomUUID } from 'crypto';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { invoke, type RouteHandler } from '../../utils/route-harness';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { createSyncApiClient } from '@/application/services/sync-api/create-sync-api-client';
import { SYNC_API_SCOPE_TIM_READ } from '@/infrastructure/auth/sync-api-key';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';

/**
 * String concat (bukan template literal `Bearer ${...}`) — lihat skill
 * `secret-pattern-redaction-in-file-writes`: tooling penulis file bisa
 * memangling template literal yang diikuti langsung kata "Bearer".
 */
function authHeader(plaintextKey: string): { authorization: string } {
  return { authorization: 'Bearer ' + plaintextKey };
}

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
      nip: `19${randomUUID().replace(/-/g, '')}`.slice(0, 18),
      menaraPegawaiId: null,
    });
    const membership = await addTeamMembership(prisma, {
      timId: tim.id,
      pegawaiId: pegawai.id,
      sumber: 'MANUAL',
    });
    const client = await createSyncApiClient(prisma, {
      name: `ok-${Date.now()}`,
      scopes: [SYNC_API_SCOPE_TIM_READ],
    });

    type SnapshotItem = {
      id: string;
      pegawaiId: string;
      pegawai: { nip: string; menaraPegawaiId: string | null };
    };
    type SnapshotPage = {
      items: SnapshotItem[];
      snapshotCursor: string;
      nextAfterId: string | null;
      hasMore: boolean;
    };

    let after: string | undefined;
    let snapshotCursor: string | undefined;
    let ours: SnapshotItem | undefined;
    for (let page = 0; page < 40 && !ours; page += 1) {
      const params = new URLSearchParams({ limit: '50' });
      if (after) params.set('after', after);
      if (snapshotCursor) params.set('snapshotCursor', snapshotCursor);
      const res = await invoke(GET, {
        path: `/api/v1/sync/tim/keanggotaan/snapshot?${params.toString()}`,
        headers: { authorization: `Bearer ${client.plaintextKey}` },
      });
      expect(res.status).toBe(200);
      expect(res.json.success).toBe(true);
      const data = res.json.data as SnapshotPage;
      snapshotCursor = data.snapshotCursor;
      ours = data.items.find((item) => item.pegawaiId === pegawai.id);
      if (ours) break;
      if (!data.hasMore || !data.nextAfterId) break;
      after = data.nextAfterId;
    }

    expect(ours).toBeDefined();
    expect(ours?.id).toBe(membership.id);
    expect(ours?.pegawai.nip).toBe(pegawai.nip);
    expect(ours?.pegawai.menaraPegawaiId).toBeNull();

    const second = await invoke(GET, {
      path: `/api/v1/sync/tim/keanggotaan/snapshot?limit=1&after=${ours?.id ?? ''}&snapshotCursor=${encodeURIComponent(snapshotCursor ?? '')}`,
      headers: { authorization: `Bearer ${client.plaintextKey}` },
    });
    expect(second.status).toBe(200);
    expect((second.json.data as { snapshotCursor: string }).snapshotCursor).toBe(snapshotCursor);
  });

  it('payload membawa ID tim KIPAPP, ID unit kerja Menara, rentang periode, dan waktu pembaruan (issue #96)', async () => {
    const unit = await createTestUnitKerja(prisma, { name: 'Unit Kontrak Menara' });
    await prisma.unitKerja.update({ where: { id: unit.id }, data: { menaraUnitKerjaId: `mu-${randomUUID()}` } });
    const periode = await prisma.periodeKinerja.create({
      data: { name: 'Periode Kontrak', year: 2026, startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31') },
    });
    const tim = await createTestTim(prisma, { name: 'Tim Kontrak Menara', unitKerjaId: unit.id, periodeId: periode.id });
    await prisma.tim.update({ where: { id: tim.id }, data: { kipappTimId: `kt-${randomUUID()}` } });
    const pegawai = await createTestPegawai(prisma, undefined, {
      namaLengkap: 'Pegawai Kontrak',
      unitKerjaId: unit.id,
      nip: `19${randomUUID().replace(/-/g, '')}`.slice(0, 18),
      menaraPegawaiId: `mp-${randomUUID()}`,
    });
    const timDb = await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } });
    const unitDb = await prisma.unitKerja.findUniqueOrThrow({ where: { id: unit.id } });
    const expectedTim = {
      id: tim.id,
      name: 'Tim Kontrak Menara',
      kipappTimId: timDb.kipappTimId,
      unitKerja: { id: unit.id, name: unit.name, code: unit.code, menaraUnitKerjaId: unitDb.menaraUnitKerjaId },
      periode: { id: periode.id, name: 'Periode Kontrak', year: 2026, startDate: '2026-01-01', endDate: '2026-12-31' },
      deletedAt: null,
    };
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'MANUAL' });
    const client = await createSyncApiClient(prisma, { name: `k96-${Date.now()}`, scopes: [SYNC_API_SCOPE_TIM_READ] });
    let after: string | undefined;
    let found: Record<string, unknown> | undefined;
    for (let page = 0; page < 40 && !found; page += 1) {
      const params = new URLSearchParams({ limit: '50' });
      if (after) params.set('after', after);
      const res = await invoke(GET, {
        path: `/api/v1/sync/tim/keanggotaan/snapshot?${params.toString()}`,
        headers: { authorization: `Bearer ${client.plaintextKey}` },
      });
      const data = res.json.data as { items: Array<Record<string, unknown>>; hasMore: boolean; nextAfterId: string | null };
      found = data.items.find((item) => item.id === membership.id);
      if (!data.hasMore || !data.nextAfterId) break;
      after = data.nextAfterId;
    }
    expect(found).toMatchObject({
      tim: expectedTim,
      pegawai: { nip: pegawai.nip, menaraPegawaiId: pegawai.menaraPegawaiId },
      statusUpdatedAt: null,
      updatedAt: membership.updatedAt.toISOString(),
    });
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

  it('membandingkan tanggalMulai dengan tanggal WITA pada waktu snapshot, bukan instan UTC', async () => {
    // 2026-03-09T18:00Z = 10 Maret 02:00 WITA: keanggotaan yang mulai 10 Maret
    // sudah aktif. Membandingkan kolom DATE (00:00Z) dengan instan `at`
    // membuangnya setiap hari pukul 00:00–08:00 WITA.
    const at = new Date('2026-03-09T18:00:00Z');
    const tanggalWita = new Date('2026-03-10T00:00:00Z');
    const unit = await createTestUnitKerja(prisma, { name: 'Unit Snapshot WITA' });
    const tim = await createTestTim(prisma, { name: 'Tim Snapshot WITA', unitKerjaId: unit.id });
    const nip = () => `19${randomUUID().replace(/-/g, '')}`.slice(0, 18);
    const mulai = await createTestPegawai(prisma, undefined, { namaLengkap: 'Mulai WITA', unitKerjaId: unit.id, nip: nip() });
    const mulaiRow = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: mulai.id, sumber: 'MANUAL' });
    await prisma.anggotaTim.update({
      where: { id: mulaiRow.id },
      data: { createdAt: new Date(at.getTime() - 86_400_000), tanggalMulai: tanggalWita },
    });
    const { encodeSnapshotCursor } = await import('@/application/services/sync-api/tim-membership-snapshot');
    const client = await createSyncApiClient(prisma, { name: `wita-${Date.now()}`, scopes: [SYNC_API_SCOPE_TIM_READ] });
    const res = await invoke(GET, {
      path: `/api/v1/sync/tim/keanggotaan/snapshot?limit=200&snapshotCursor=${encodeURIComponent(encodeSnapshotCursor(at))}`,
      headers: { authorization: 'Bearer ' + client.plaintextKey },
    });
    expect(res.status).toBe(200);
    const ids = ((res.json.data as { items: Array<{ id: string }> }).items).map((item) => item.id);
    expect(ids).toContain(mulaiRow.id);
  });

  it('tim tanpa unit kerja/periode tertaut: snapshot mengembalikan unitKerja/periode null (bukan error)', async () => {
    const tim = await createTestTim(prisma, { name: 'Tim Snapshot Tanpa Unit Periode' });
    const pegawai = await createTestPegawai(prisma, undefined, { namaLengkap: 'Pegawai Tanpa Unit Periode' });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'MANUAL' });
    const { encodeSnapshotCursor } = await import('@/application/services/sync-api/tim-membership-snapshot');
    const client = await createSyncApiClient(prisma, {
      name: `no-unit-periode-${Date.now()}`,
      scopes: [SYNC_API_SCOPE_TIM_READ],
    });

    const res = await invoke(GET, {
      path: `/api/v1/sync/tim/keanggotaan/snapshot?limit=200&snapshotCursor=${encodeURIComponent(encodeSnapshotCursor(new Date()))}`,
      headers: { authorization: `Bearer ${client.plaintextKey}` },
    });
    expect(res.status).toBe(200);
    type Item = { id: string; tim: { unitKerja: unknown; periode: unknown } };
    const item = (res.json.data as { items: Item[] }).items.find((i) => i.id === membership.id);
    expect(item).toBeDefined();
    expect(item!.tim.unitKerja).toBeNull();
    expect(item!.tim.periode).toBeNull();
  });

  it('issue #58 (gapless snapshot/changes): keanggotaan tim yang sudah terhapus tidak muncul di snapshot', async () => {
    // Konsistensi snapshot/changes (issue #49 AC41 "tanpa celah"): TIM_DIHAPUS
    // sudah tercatat di /changes untuk keanggotaan ini (lihat
    // tim-team-changes.test.ts AC2). Bila snapshot BARU (dibuat SETELAH hapus)
    // tetap menyertakan keanggotaan ini seolah timnya masih aktif, konsumen
    // yang onboarding dari snapshot ini lalu lanjut /changes dari cursor-nya
    // TIDAK AKAN PERNAH melihat TIM_DIHAPUS (sudah terjadi di masa lalu,
    // sebelum cursor baseline-nya) — salinannya permanen keliru.
    const unit = await createTestUnitKerja(prisma, { name: `Unit Snapshot Tim Terhapus ${Date.now()}` });
    const tim = await createTestTim(prisma, { name: 'Tim Akan Dihapus Snapshot', unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'MANUAL' });
    await new PrismaTimRepository(prisma).softDelete(tim.id);

    const client = await createSyncApiClient(prisma, {
      name: `deleted-team-${Date.now()}`,
      scopes: [SYNC_API_SCOPE_TIM_READ],
    });
    const res = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/snapshot?limit=200',
      headers: authHeader(client.plaintextKey),
    });
    expect(res.status).toBe(200);
    const ids = ((res.json.data as { items: Array<{ id: string }> }).items).map((item) => item.id);
    expect(ids).not.toContain(membership.id);
  });
});
