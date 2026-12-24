/**
 * Issue #52 — Daftar anggota menampilkan periode, sumber, dan riwayat.
 * - GET /tim/:id/anggota mengembalikan tanggalMulai dan sumber per anggota aktif.
 * - GET /tim/:id/anggota?riwayat=true mengembalikan hanya anggota yang sudah
 *   keluar (deletedAt terisi), dengan tanggalMulai dan tanggalSelesai.
 * - Riwayat memakai scope baca yang sama dengan anggota aktif (canReadTim):
 *   di luar scope → 404, bukan 403 (keberadaan tim tidak boleh bocor).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { removeTeamMembership } from '@/application/services/team-membership-writer';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
let listAnggota: RouteHandler;
let fx: OrgFixture;
let other: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  listAnggota = (await import('@/app/api/v1/tim/[id]/anggota/route')).GET;
  fx = await createOrgFixture(prisma, 'Riwayat A');
  other = await createOrgFixture(prisma, 'Riwayat B');
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('GET /api/v1/tim/:id/anggota — daftar aktif (issue #52)', () => {
  it('menampilkan tanggalMulai dan sumber tiap anggota aktif', async () => {
    as(fx.kepala);
    const res = await invoke(listAnggota, { params: { id: fx.tim.id } });

    expect(res.status).toBe(200);
    expect(res.json.data.length).toBeGreaterThan(0);
    for (const anggota of res.json.data) {
      expect(anggota.tanggalMulai).toBeDefined();
      expect(['MANUAL', 'KIPAPP']).toContain(anggota.sumber);
      expect(anggota.tanggalSelesai).toBeNull();
    }
  });

  it('tidak menyertakan anggota yang sudah keluar', async () => {
    const target = await prisma.anggotaTim.findFirstOrThrow({
      where: { timId: fx.tim.id, pegawaiId: fx.anggota.id },
    });
    await removeTeamMembership(prisma, target.id);

    as(fx.kepala);
    const res = await invoke(listAnggota, { params: { id: fx.tim.id } });

    expect(res.status).toBe(200);
    expect(res.json.data.map((a: { id: string }) => a.id)).not.toContain(target.id);
  });
});

describe('GET /api/v1/tim/:id/anggota?riwayat=true — riwayat (issue #52)', () => {
  it('mengembalikan hanya anggota yang sudah keluar, dengan tanggalMulai dan tanggalSelesai', async () => {
    const target = await prisma.anggotaTim.findFirstOrThrow({
      where: { timId: fx.tim.id, pegawaiId: fx.anggota.id },
    });
    // Idempotent terhadap urutan test: keluarkan hanya bila belum.
    if (!target.deletedAt) {
      await removeTeamMembership(prisma, target.id);
    }

    as(fx.kepala);
    const res = await invoke(listAnggota, {
      path: `/api/v1/tim/${fx.tim.id}/anggota?riwayat=true`,
      params: { id: fx.tim.id },
    });

    expect(res.status).toBe(200);
    expect(res.json.data.length).toBeGreaterThan(0);
    const row = res.json.data.find((a: { id: string }) => a.id === target.id);
    expect(row).toBeDefined();
    expect(row.tanggalMulai).toBeDefined();
    expect(row.tanggalSelesai).toBeDefined();
    expect(row.tanggalSelesai).not.toBeNull();

    // Anggota aktif (ketua) tidak boleh muncul di riwayat.
    const ketuaRow = await prisma.anggotaTim.findFirstOrThrow({ where: { timId: fx.tim.id, pegawaiId: fx.ketua.id } });
    expect(res.json.data.map((a: { id: string }) => a.id)).not.toContain(ketuaRow.id);
  });

  it('riwayat tunduk pada scope baca tim yang sama dengan anggota aktif: di luar scope → 404', async () => {
    for (const actor of [fx.outsider, fx.atasan, other.atasan, other.ketua]) {
      as(actor);
      const res = await invoke(listAnggota, {
        path: `/api/v1/tim/${fx.tim.id}/anggota?riwayat=true`,
        params: { id: fx.tim.id },
      });
      expect(res.status, actor.role).toBe(404);
    }
  });

  it('riwayat terlihat oleh pihak yang boleh melihat tim: ketua tim, Kepala, dan Bagian Umum', async () => {
    // fx.anggota sudah dikeluarkan di tes sebelumnya, jadi tidak dipakai di sini.
    for (const actor of [fx.ketua, fx.kepala, fx.umum]) {
      as(actor);
      const res = await invoke(listAnggota, {
        path: `/api/v1/tim/${fx.tim.id}/anggota?riwayat=true`,
        params: { id: fx.tim.id },
      });
      expect(res.status, actor.role).toBe(200);
    }
  });
});
