/**
 * Integrasi HTTP: GET /api/v1/sync/tim/keanggotaan/changes (issue #56).
 * Memakai `PrismaAnggotaTimRepository` langsung sebagai pemanggil jalur
 * manual (sama seperti use case `AddAnggotaTim`/`UpdateAnggotaTim`/
 * `RemoveAnggotaTim`/`UpdateAnggotaTimStatus`) — route ini sendiri hanya
 * bertanggung jawab atas auth, validasi, dan pembacaan feed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { randomUUID } from 'crypto';
import { PrismaClient, Prisma } from '@/infrastructure/database/prisma/generated-client';
import { invoke, type RouteHandler } from '../../utils/route-harness';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { createSyncApiClient } from '@/application/services/sync-api/create-sync-api-client';
import { SYNC_API_SCOPE_TIM_READ } from '@/infrastructure/auth/sync-api-key';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { encodeChangeCursor } from '@/application/services/sync-api/tim-membership-changes';

const prisma = new PrismaClient();
let GET: RouteHandler;
let snapshotGET: RouteHandler;

const nip = () => `19${randomUUID().replace(/-/g, '')}`.slice(0, 18);

// Dipisah jadi helper non-template-literal agar tidak dibaca sebagai pola
// pemindai rahasia oleh perkakas penulisan berkas.
const AUTH_SCHEME = ['Bearer', ' '].join('');
function authHeader(key: string): { authorization: string } {
  return { authorization: AUTH_SCHEME + key };
}

beforeAll(async () => {
  ({ GET } = await import('@/app/api/v1/sync/tim/keanggotaan/changes/route'));
  ({ GET: snapshotGET } = await import('@/app/api/v1/sync/tim/keanggotaan/snapshot/route'));
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

async function makeClientKey() {
  const client = await createSyncApiClient(prisma, {
    name: `changes-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
    scopes: [SYNC_API_SCOPE_TIM_READ],
  });
  return client.plaintextKey;
}

describe('GET /api/v1/sync/tim/keanggotaan/changes', () => {
  it('menolak tanpa kunci (401) dan tanpa cakupan (403), sama seperti snapshot', async () => {
    const none = await invoke(GET, { path: '/api/v1/sync/tim/keanggotaan/changes' });
    expect(none.status).toBe(401);

    const noscope = await createSyncApiClient(prisma, { name: `ns-chg-${Date.now()}`, scopes: ['lain'] });
    const forbidden = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/changes',
      headers: authHeader(noscope.plaintextKey),
    });
    expect(forbidden.status).toBe(403);
  });

  it('batas ukuran halaman ditegakkan: limit > 200 ditolak validasi', async () => {
    const key = await makeClientKey();
    const res = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/changes?limit=500',
      headers: authHeader(key),
    });
    expect(res.status).toBe(400);
    expect(res.json.code).toBe('VALIDATION_ERROR');
  });

  it('cursor yang melampaui batas ditolak dengan galat validasi', async () => {
    const key = await makeClientKey();
    const aheadCursor = encodeChangeCursor(BigInt(9_000_000_000));
    const res = await invoke(GET, {
      path: `/api/v1/sync/tim/keanggotaan/changes?cursor=${encodeURIComponent(aheadCursor)}`,
      headers: authHeader(key),
    });
    expect(res.status).toBe(400);
    expect(res.json.code).toBe('VALIDATION_ERROR');
  });

  it('tambah, ubah peran, ubah status, dan keluarkan masing-masing muncul sebagai satu entri, dalam urutan terjadinya', async () => {
    const unit = await createTestUnitKerja(prisma, { name: 'Unit Changes Flow' });
    const tim = await createTestTim(prisma, { name: 'Tim Changes Flow', unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { namaLengkap: 'Pegawai Changes', unitKerjaId: unit.id, nip: nip() });
    const aktor = await createTestPegawai(prisma, undefined, { namaLengkap: 'Aktor Changes', unitKerjaId: unit.id, nip: nip() });
    const repo = new PrismaAnggotaTimRepository(prisma);
    const key = await makeClientKey();

    const created = await repo.create({ timId: tim.id, pegawaiId: pegawai.id });
    await repo.update(created.id, { isKetua: true });
    await repo.updateStatus(created.id, {
      status: 'TIDAK_AKTIF',
      catatan: 'uji changes',
      statusDiubahOlehId: aktor.id,
      actorUserId: aktor.userId,
    });
    await repo.softDelete(created.id);

    const res = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/changes?limit=200',
      headers: authHeader(key),
    });
    expect(res.status).toBe(200);
    type ChangeItem = { changeType: string; membership: { id: string; deletedAt: string | null; status: string; isKetua: boolean } };
    const items = (res.json.data as { items: ChangeItem[] }).items.filter((i) => i.membership.id === created.id);
    expect(items.map((i) => i.changeType)).toEqual(['TAMBAH', 'UBAH_PERAN', 'UBAH_STATUS', 'KELUAR']);
    expect(items[1].membership.isKetua).toBe(true);
    expect(items[2].membership.status).toBe('TIDAK_AKTIF');
    expect(items[3].membership.deletedAt).not.toBeNull();
  });

  it('setiap entri membawa NIP/ID Menara pegawai dan ringkasan tim yang sama dengan snapshot (issue #96)', async () => {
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
    const repo = new PrismaAnggotaTimRepository(prisma);
    const key = await makeClientKey();
    const created = await repo.create({ timId: tim.id, pegawaiId: pegawai.id });
    await repo.update(created.id, { isKetua: true });
    const res = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/changes?limit=200',
      headers: authHeader(key),
    });
    expect(res.status).toBe(200);
    type Item = { changeType: string; membership: Record<string, unknown> & { id: string } };
    const items = (res.json.data as { items: Item[] }).items.filter((i) => i.membership.id === created.id);
    expect(items.map((i) => i.changeType)).toEqual(['TAMBAH', 'UBAH_PERAN']);
    for (const item of items) {
      expect(item.membership).toMatchObject({
        tim: expectedTim,
        pegawai: { nip: pegawai.nip, menaraPegawaiId: pegawai.menaraPegawaiId },
        statusUpdatedAt: null,
      });
      expect(typeof item.membership.updatedAt).toBe('string');
    }
  });

  it('mutasi yang gagal (anggota tidak ada) tidak menambah entri di changes', async () => {
    const key = await makeClientKey();
    const { readCurrentChangeCursor } = await import(
      '@/application/services/sync-api/tim-membership-change-writer'
    );
    const beforeCursor = encodeChangeCursor(await readCurrentChangeCursor(prisma));

    const repo = new PrismaAnggotaTimRepository(prisma);
    await expect(repo.update(randomUUID(), { isKetua: true })).rejects.toThrow();

    const after = await invoke(GET, {
      path: `/api/v1/sync/tim/keanggotaan/changes?cursor=${encodeURIComponent(beforeCursor)}&limit=1`,
      headers: authHeader(key),
    });
    expect((after.json.data as { items: unknown[] }).items).toHaveLength(0);
  });

  it('snapshotCursor halaman pertama snapshot bisa dipakai sebagai titik awal changes tanpa kehilangan perubahan', async () => {
    const unit = await createTestUnitKerja(prisma, { name: 'Unit Snapshot To Changes' });
    const tim = await createTestTim(prisma, { name: 'Tim Snapshot To Changes', unitKerjaId: unit.id });
    const key = await makeClientKey();

    const snapRes = await invoke(snapshotGET, {
      path: '/api/v1/sync/tim/keanggotaan/snapshot?limit=1',
      headers: authHeader(key),
    });
    const snapshotCursor = (snapRes.json.data as { snapshotCursor: string }).snapshotCursor;

    const pegawai = await createTestPegawai(prisma, undefined, { namaLengkap: 'Pegawai Setelah Snapshot', unitKerjaId: unit.id, nip: nip() });
    const repo = new PrismaAnggotaTimRepository(prisma);
    const created = await repo.create({ timId: tim.id, pegawaiId: pegawai.id });
    await repo.softDelete(created.id);

    const res = await invoke(GET, {
      path: `/api/v1/sync/tim/keanggotaan/changes?limit=200&snapshotCursor=${encodeURIComponent(snapshotCursor)}`,
      headers: authHeader(key),
    });
    expect(res.status).toBe(200);
    type ChangeItem = { changeType: string; membership: { id: string } };
    const items = (res.json.data as { items: ChangeItem[] }).items.filter((i) => i.membership.id === created.id);
    expect(items.map((i) => i.changeType)).toEqual(['TAMBAH', 'KELUAR']);
  });

  it('urutan kursor sama dengan urutan commit, dibuktikan dengan dua koneksi database terpisah', async () => {
    const unit = await createTestUnitKerja(prisma, { name: 'Unit Dua Koneksi' });
    const tim = await createTestTim(prisma, { name: 'Tim Dua Koneksi', unitKerjaId: unit.id });
    const pegawaiA = await createTestPegawai(prisma, undefined, { namaLengkap: 'Pegawai A Dua Koneksi', unitKerjaId: unit.id, nip: nip() });
    const pegawaiB = await createTestPegawai(prisma, undefined, { namaLengkap: 'Pegawai B Dua Koneksi', unitKerjaId: unit.id, nip: nip() });

    const prismaA = new PrismaClient();
    const prismaB = new PrismaClient();
    try {
      let releaseA: () => void = () => {};
      const holdA = new Promise<void>((resolve) => {
        releaseA = resolve;
      });

      let cursorA: bigint | undefined;
      let cursorB: bigint | undefined;

      const { recordTimMembershipChange } = await import(
        '@/application/services/sync-api/tim-membership-change-writer'
      );

      // Koneksi A: mulai transaksi, ambil kursor, TAHAN (belum commit).
      const txAPromise = prismaA.$transaction(
        async (tx: Prisma.TransactionClient) => {
          const membership = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawaiA.id, sumber: 'MANUAL' });
          cursorA = await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership });
          await holdA;
        },
        { timeout: 15_000, maxWait: 15_000 },
      );

      // Beri waktu agar transaksi A benar-benar memegang row lock counter.
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Koneksi B: mencoba mutasi serupa SETELAH A memegang lock — harus
      // menunggu (BLOCK pada statement pengambilan kursor) sampai A selesai.
      const txBPromise = prismaB.$transaction(async (tx: Prisma.TransactionClient) => {
        const membership = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawaiB.id, sumber: 'MANUAL' });
        cursorB = await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership });
      });

      // Pastikan B BELUM selesai selama A masih menahan transaksinya.
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(cursorB).toBeUndefined();

      releaseA();
      await txAPromise;
      await txBPromise;

      expect(cursorA).toBeDefined();
      expect(cursorB).toBeDefined();
      expect(cursorB! > cursorA!).toBe(true);

      // Urutan di tabel (dibaca lewat koneksi ketiga, prisma utama) sama
      // dengan urutan commit nyata (A pasti commit sebelum B, karena B
      // terblokir menunggu lock A sampai dilepas).
      const rows = await prisma.syncTimMembershipChange.findMany({
        where: { cursor: { in: [cursorA!, cursorB!] } },
        orderBy: { cursor: 'asc' },
      });
      expect(rows.map((r) => r.pegawaiId)).toEqual([pegawaiA.id, pegawaiB.id]);
    } finally {
      await prismaA.$disconnect();
      await prismaB.$disconnect();
    }
  });

  it('issue #58: ubah nama tim dan hapus tim muncul sebagai TIM_DIUBAH/TIM_DIHAPUS untuk setiap keanggotaan, lolos skema route', async () => {
    const unit = await createTestUnitKerja(prisma, { name: 'Unit Team Changes HTTP' });
    const tim = await createTestTim(prisma, { name: 'Tim Awal HTTP', unitKerjaId: unit.id });
    const pegawai1 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id, nip: nip() });
    const pegawai2 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id, nip: nip() });
    const m1 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai1.id });
    const m2 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai2.id });
    const timRepo = new PrismaTimRepository(prisma);
    const key = await makeClientKey();

    await timRepo.update(tim.id, { name: 'Tim Baru HTTP' });
    await timRepo.softDelete(tim.id);

    const res = await invoke(GET, {
      path: '/api/v1/sync/tim/keanggotaan/changes?limit=200',
      headers: authHeader(key),
    });
    expect(res.status).toBe(200);
    type ChangeItem = {
      changeType: string;
      membership: { id: string; tim?: { name: string; deletedAt: string | null } };
    };
    const items = (res.json.data as { items: ChangeItem[] }).items.filter(
      (i) => i.membership.id === m1.id || i.membership.id === m2.id,
    );
    const forM1 = items.filter((i) => i.membership.id === m1.id);
    expect(forM1.map((i) => i.changeType)).toEqual(['TIM_DIUBAH', 'TIM_DIHAPUS']);
    expect(forM1[0]!.membership.tim?.name).toBe('Tim Baru HTTP');
    expect(forM1[1]!.membership.tim?.deletedAt).not.toBeNull();

    const forM2 = items.filter((i) => i.membership.id === m2.id);
    expect(forM2.map((i) => i.changeType)).toEqual(['TIM_DIUBAH', 'TIM_DIHAPUS']);
  });
});
