/**
 * HTTP layer — POST /api/v1/siklus-penugasan/ensure-weekly dengan auth tiruan
 * dan PostgreSQL nyata: siklus minggu ini/depan (kalender WITA) dibuat dan
 * langsung dirilis untuk ketua tim, idempoten, dan menutup siklus lama tim.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'bun:test';
import { NextRequest } from 'next/server';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestHierarchy,
  createTestPegawai,
  createTestUser,
  cleanupTestData,
} from '../../utils/test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { getWitaWeekBounds, toIsoDate } from '@/shared/utils/siklus-dates';

vi.mock('@/infrastructure/auth/auth', () => ({
  auth: vi.fn(),
}));

const prisma = new PrismaClient();

type RouteResult = { status: number; json: () => Promise<unknown> };
type SiklusJson = {
  data: { id: string; status: string; startDate: string; endDate: string; created: boolean; closedCount: number };
};

let auth: ReturnType<typeof vi.fn>;
let ensureWeekly: (req: NextRequest) => Promise<RouteResult>;
let fx: { timId: string; ketuaPegawaiId: string; ketuaUserId: string; anggotaPegawaiId: string; anggotaUserId: string };

function sessionFor(pegawaiId: string, userId: string) {
  return {
    user: {
      id: userId,
      email: 'test@example.com',
      name: 'Test User',
      pegawai: { id: pegawaiId, nip: '199001012020121001', namaLengkap: 'Test', jabatan: 'Statistisi', role: 'PEGAWAI' },
    },
  };
}

function post(body: unknown) {
  return new NextRequest('http://localhost/api/v1/siklus-penugasan/ensure-weekly', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/v1/siklus-penugasan/ensure-weekly', () => {
  beforeAll(async () => {
    auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
    ensureWeekly = (await import('@/app/api/v1/siklus-penugasan/ensure-weekly/route')).POST;

    await cleanupTestData(prisma);
    const h = await createTestHierarchy(prisma);
    const anggotaUser = await createTestUser(prisma);
    const anggotaPegawai = await createTestPegawai(prisma, anggotaUser.id, {
      unitKerjaId: h.unitKerja.id,
      role: 'PEGAWAI',
    });
    await addTeamMembership(prisma, { timId: h.tim.id, pegawaiId: anggotaPegawai.id, isKetua: false });
    fx = {
      timId: h.tim.id,
      ketuaPegawaiId: h.pegawai.id,
      ketuaUserId: h.user.id,
      anggotaPegawaiId: anggotaPegawai.id,
      anggotaUserId: anggotaUser.id,
    };
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('anggota biasa ditolak 403', async () => {
    auth.mockResolvedValue(sessionFor(fx.anggotaPegawaiId, fx.anggotaUserId));
    const res = await ensureWeekly(post({ timId: fx.timId, minggu: 'INI' }));
    expect(res.status).toBe(403);
  });

  it('input tidak valid ditolak 400', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const res = await ensureWeekly(post({ timId: 'bukan-uuid', minggu: 'LUSA' }));
    expect(res.status).toBe(400);
  });

  it('ketua: siklus lama yang lewat ditutup, minggu ini dibuat dan langsung dirilis', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    // Siklus DRAFT dua minggu lalu yang tak pernah dirilis
    const lalu = getWitaWeekBounds(new Date(), -2);
    const lama = await prisma.siklusPenugasan.create({
      data: { timId: fx.timId, jenis: 'MINGGUAN', startDate: lalu.start, endDate: lalu.end, status: 'DRAFT' },
    });

    const res = await ensureWeekly(post({ timId: fx.timId, minggu: 'INI' }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as SiklusJson;
    const ini = getWitaWeekBounds(new Date());
    expect(json.data.startDate).toBe(toIsoDate(ini.start));
    expect(json.data.endDate).toBe(toIsoDate(ini.end));
    expect(json.data.status).toBe('DIRILIS');
    // Penutupan bisa sudah membuat minggu ini (aturan batas bulan), jadi created boleh false.
    expect(json.data.closedCount).toBeGreaterThanOrEqual(1);

    const lamaAfter = await prisma.siklusPenugasan.findUniqueOrThrow({ where: { id: lama.id } });
    expect(lamaAfter.status).toBe('DITUTUP');

    // Panggilan kedua idempoten
    const again = (await (await ensureWeekly(post({ timId: fx.timId }))).json()) as SiklusJson;
    expect(again.data.id).toBe(json.data.id);
    expect(again.data.created).toBe(false);
    const count = await prisma.siklusPenugasan.count({
      where: { timId: fx.timId, jenis: 'MINGGUAN', startDate: ini.start, deletedAt: null },
    });
    expect(count).toBe(1);
  });

  it('ketua: minggu depan', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const res = await ensureWeekly(post({ timId: fx.timId, minggu: 'DEPAN' }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as SiklusJson;
    expect(json.data.startDate).toBe(toIsoDate(getWitaWeekBounds(new Date(), 1).start));
    expect(json.data.status).toBe('DIRILIS');
  });
});
