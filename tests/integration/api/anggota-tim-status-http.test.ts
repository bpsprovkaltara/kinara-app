/**
 * Issue #54 — Status lapangan pada keanggotaan tim.
 * PATCH /api/v1/tim/:id/anggota/:anggotaId/status
 * - Self boleh mengubah status miliknya sendiri.
 * - Ketua tim boleh mengubah status anggota TIM ITU.
 * - PPK/ADMIN_HR boleh mengubah status siapa pun.
 * - Selainnya (outsider, ATASAN yang bukan ketua tim ini) -> 403.
 * - Baris di luar scope tim (IDOR) -> 404.
 * - Keanggotaan yang sudah berakhir (tanggalSelesai/deletedAt terisi) -> 409.
 * - Body tidak valid -> 400.
 * - Setiap perubahan sukses menulis kolom audit (statusDiubahOlehId/Pada)
 *   dan satu baris ActivityLog.
 * - TIDAK_AKTIF tidak mengubah akses: canReadTim/daftar anggota tetap sama.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { removeTeamMembership } from '@/application/services/team-membership-writer';
import { canReadTim } from '@/application/policies/access-tim-policy';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
let patchStatus: RouteHandler;
let listAnggota: RouteHandler;
let fx: OrgFixture;
let other: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

async function anggotaRowId(timId: string, pegawaiId: string) {
  const row = await prisma.anggotaTim.findFirstOrThrow({ where: { timId, pegawaiId } });
  return row.id;
}

beforeAll(async () => {
  auth = mocked((await import('@/infrastructure/auth/auth')).auth);
  patchStatus = (await import('@/app/api/v1/tim/[id]/anggota/[anggotaId]/status/route')).PATCH;
  listAnggota = (await import('@/app/api/v1/tim/[id]/anggota/route')).GET;
  fx = await createOrgFixture(prisma, 'Status A');
  other = await createOrgFixture(prisma, 'Status B');
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('PATCH /api/v1/tim/:id/anggota/:anggotaId/status (issue #54) — matriks role', () => {
  it('pegawai boleh mengubah status miliknya sendiri', async () => {
    const anggotaId = await anggotaRowId(fx.tim.id, fx.anggota.id);
    as(fx.anggota);
    const res = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
      params: { id: fx.tim.id, anggotaId },
      body: { status: 'TIDAK_AKTIF', catatan: 'Sedang tugas luar' },
    });

    expect(res.status).toBe(200);
    expect(res.json.data.status).toBe('TIDAK_AKTIF');
    expect(res.json.data.catatan).toBe('Sedang tugas luar');
  });

  it('ketua tim boleh mengubah status anggota tim itu', async () => {
    const anggotaId = await anggotaRowId(fx.tim.id, fx.anggota.id);
    as(fx.ketua);
    const res = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
      params: { id: fx.tim.id, anggotaId },
      body: { status: 'SESUAI' },
    });

    expect(res.status).toBe(200);
    expect(res.json.data.status).toBe('SESUAI');
  });

  it('PPK dan ADMIN_HR boleh mengubah status siapa pun', async () => {
    const anggotaId = await anggotaRowId(fx.tim.id, fx.anggota.id);
    for (const actor of [fx.ppk, fx.adminHr]) {
      as(actor);
      const res = await invoke(patchStatus, {
        method: 'PATCH',
        path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
        params: { id: fx.tim.id, anggotaId },
        body: { status: 'TIDAK_AKTIF', catatan: `diubah oleh ${actor.role}` },
      });
      expect(res.status, actor.role).toBe(200);
    }
  });

  it('outsider dan ATASAN yang bukan ketua tim ini -> 403', async () => {
    const anggotaId = await anggotaRowId(fx.tim.id, fx.anggota.id);
    for (const actor of [fx.outsider, fx.atasan, other.ketua]) {
      as(actor);
      const res = await invoke(patchStatus, {
        method: 'PATCH',
        path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
        params: { id: fx.tim.id, anggotaId },
        body: { status: 'TIDAK_AKTIF' },
      });
      expect(res.status, actor.role).toBe(403);
    }
  });

  it('anggota lain di tim yang sama (bukan ketua) tidak boleh mengubah status anggota lain -> 403', async () => {
    // fx.anggota mencoba mengubah status fx.ketua (bukan dirinya, bukan ketua)
    const anggotaId = await anggotaRowId(fx.tim.id, fx.ketua.id);
    as(fx.anggota);
    const res = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
      params: { id: fx.tim.id, anggotaId },
      body: { status: 'TIDAK_AKTIF' },
    });
    expect(res.status).toBe(403);
  });

  it('baris anggota dari tim lain (IDOR) -> 404, bukan 403 (tidak membocorkan keberadaan)', async () => {
    const otherAnggotaId = await anggotaRowId(other.tim.id, other.anggota.id);
    as(fx.ppk);
    const res = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${fx.tim.id}/anggota/${otherAnggotaId}/status`,
      params: { id: fx.tim.id, anggotaId: otherAnggotaId },
      body: { status: 'TIDAK_AKTIF' },
    });
    expect(res.status).toBe(404);
  });

  it('keanggotaan yang sudah berakhir -> 409, bukan 200 diam-diam', async () => {
    const target = await prisma.anggotaTim.findFirstOrThrow({ where: { timId: other.tim.id, pegawaiId: other.anggota.id } });
    await removeTeamMembership(prisma, target.id);

    as(other.ppk);
    const res = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${other.tim.id}/anggota/${target.id}/status`,
      params: { id: other.tim.id, anggotaId: target.id },
      body: { status: 'TIDAK_AKTIF' },
    });
    expect(res.status).toBe(409);
  });

  it('status tidak valid -> 400', async () => {
    const anggotaId = await anggotaRowId(fx.tim.id, fx.anggota.id);
    as(fx.ppk);
    const res = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
      params: { id: fx.tim.id, anggotaId },
      body: { status: 'BUKAN_STATUS_VALID' },
    });
    expect(res.status).toBe(400);
  });

  it('tanpa sesi -> 401', async () => {
    const anggotaId = await anggotaRowId(fx.tim.id, fx.anggota.id);
    as(null);
    const res = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
      params: { id: fx.tim.id, anggotaId },
      body: { status: 'TIDAK_AKTIF' },
    });
    expect(res.status).toBe(401);
  });
});

describe('Jejak audit perubahan status (issue #54)', () => {
  it('menulis statusDiubahOlehId/statusDiubahPada dan satu baris ActivityLog per perubahan sukses', async () => {
    const anggotaId = await anggotaRowId(fx.tim.id, fx.anggota.id);
    const before = await prisma.activityLog.count({ where: { entityType: 'anggota_tim', entityId: anggotaId } });

    as(fx.ppk);
    const res = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
      params: { id: fx.tim.id, anggotaId },
      body: { status: 'TIDAK_AKTIF', catatan: 'Audit trail check' },
    });
    expect(res.status).toBe(200);

    const row = await prisma.anggotaTim.findUniqueOrThrow({ where: { id: anggotaId } });
    expect(row.statusDiubahOlehId).toBe(fx.ppk.id);
    expect(row.statusDiubahPada).not.toBeNull();

    const after = await prisma.activityLog.count({ where: { entityType: 'anggota_tim', entityId: anggotaId } });
    expect(after).toBe(before + 1);

    const log = await prisma.activityLog.findFirstOrThrow({
      where: { entityType: 'anggota_tim', entityId: anggotaId },
      orderBy: { createdAt: 'desc' },
    });
    expect(log.actorId).toBe(fx.ppk.userId);
    expect(log.newValue).toBe('TIDAK_AKTIF');
    expect(log.verb).toBe('update_status');
  });
});

describe('TIDAK_AKTIF tidak mengubah akses data tim (issue #54)', () => {
  it('canReadTim tetap true untuk anggota aktif berstatus TIDAK_AKTIF', async () => {
    const anggotaId = await anggotaRowId(fx.tim.id, fx.anggota.id);
    as(fx.anggota);
    const setStatusRes = await invoke(patchStatus, {
      method: 'PATCH',
      path: `/api/v1/tim/${fx.tim.id}/anggota/${anggotaId}/status`,
      params: { id: fx.tim.id, anggotaId },
      body: { status: 'TIDAK_AKTIF' },
    });
    expect(setStatusRes.status).toBe(200);

    const canRead = await canReadTim(prisma, fx.anggota.id, fx.tim.id);
    expect(canRead).toBe(true);
  });

  it('daftar anggota aktif tetap menyertakan anggota TIDAK_AKTIF (bukan disembunyikan)', async () => {
    as(fx.ppk);
    const res = await invoke(listAnggota, { params: { id: fx.tim.id } });
    expect(res.status).toBe(200);
    const row = res.json.data.find((a: { pegawaiId: string }) => a.pegawaiId === fx.anggota.id);
    expect(row).toBeDefined();
    expect(row.status).toBe('TIDAK_AKTIF');
  });
});
