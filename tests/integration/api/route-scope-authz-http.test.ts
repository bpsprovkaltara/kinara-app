/**
 * Regresi temuan otorisasi PR #15 (4–7): route yang hanya memeriksa session
 * tanpa policy/scope. Aturan yang dikunci di sini:
 * - POST /unit-kerja hanya PPK/ADMIN_HR.
 * - Detail tim, anggota tim, dan bahan tim/proyek/kegiatan mengikuti scope baca
 *   yang sama dengan daftar; di luar scope → 404 agar keberadaan tidak bocor.
 * - Ubah/hapus anggota tim harus memakai anggota milik tim di URL.
 * - Bahan PERSONAL hanya untuk pembuatnya; bahan UNIT boleh diubah pembuat,
 *   PPK/ADMIN_HR, atau ketua tim aktif di unit kerja bahan.
 * - createdById bahan menyimpan ID Pegawai, bukan ID User.
 */
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createOrgFixture, invoke, sessionFor, uniq, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import * as apiCacheInvalidationAsli from '@/infrastructure/cache/api-cache-invalidation';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
// revalidateTag butuh konteks request Next; tanpa mock, write yang sukses berakhir 500.
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn(), revalidateTag: vi.fn() }));
// bun:test tidak punya importOriginal: modul asli diambil dari impor namespace
// di atas, dan factory dibuat sinkron (factory async bisa membuat bun test menggantung).
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({
  ...apiCacheInvalidationAsli,
  invalidatePlanningViews: vi.fn(),
}));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
let invalidatePlanningViews: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;
let other: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

beforeAll(async () => {
  auth = mocked((await import('@/infrastructure/auth/auth')).auth);
  invalidatePlanningViews = mocked((await import('@/infrastructure/cache/api-cache-invalidation')).invalidatePlanningViews);
  const bahan = await import('@/app/api/v1/bahan/route');
  const bahanDetail = await import('@/app/api/v1/bahan/[id]/route');
  const anggotaDetail = await import('@/app/api/v1/tim/[id]/anggota/[anggotaId]/route');
  Object.assign(r, {
    createUnit: (await import('@/app/api/v1/unit-kerja/route')).POST,
    getTim: (await import('@/app/api/v1/tim/[id]/route')).GET,
    listAnggota: (await import('@/app/api/v1/tim/[id]/anggota/route')).GET,
    patchAnggota: anggotaDetail.PATCH, removeAnggota: anggotaDetail.DELETE,
    listTimBahan: (await import('@/app/api/v1/tim/[id]/bahan/route')).GET,
    listProyekBahan: (await import('@/app/api/v1/proyek/[id]/bahan/route')).GET,
    listKegiatanBahan: (await import('@/app/api/v1/kegiatan/[id]/bahan/route')).GET,
    listBahan: bahan.GET, createBahan: bahan.POST,
    getBahan: bahanDetail.GET, patchBahan: bahanDetail.PATCH, deleteBahan: bahanDetail.DELETE,
  });
  fx = await createOrgFixture(prisma, 'Scope A');
  other = await createOrgFixture(prisma, 'Scope B');
});

beforeEach(() => invalidatePlanningViews.mockClear());

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('POST /api/v1/unit-kerja (temuan 4)', () => {
  it('menolak pegawai dan atasan; PPK boleh membuat', async () => {
    const body = () => ({ name: 'Unit HTTP Scope', code: `UK-SCOPE-${uniq()}` });
    for (const actor of [fx.anggota, fx.atasan]) {
      as(actor);
      expect((await invoke(r.createUnit, { method: 'POST', body: body() })).status, actor.role).toBe(403);
    }
    as(fx.ppk);
    expect((await invoke(r.createUnit, { method: 'POST', body: body() })).status).toBe(201);
  });
});

describe('Scope baca tim (temuan 5–6)', () => {
  const routes = ['getTim', 'listAnggota', 'listTimBahan'] as const;

  it('di luar scope → 404: pegawai bukan anggota dan ATASAN unit lain', async () => {
    for (const actor of [fx.outsider, other.atasan, other.ketua]) {
      as(actor);
      for (const name of routes) {
        expect((await invoke(r[name], { params: { id: fx.tim.id } })).status, `${name} ${actor.role}`).toBe(404);
      }
    }
  });

  it('dalam scope → 200: anggota tim, ATASAN unit tim, dan PPK', async () => {
    for (const actor of [fx.anggota, fx.atasan, fx.ppk]) {
      as(actor);
      for (const name of routes) {
        expect((await invoke(r[name], { params: { id: fx.tim.id } })).status, `${name} ${actor.role}`).toBe(200);
      }
    }
  });

  it('GET detail tim tidak membatalkan cache planning', async () => {
    as(fx.anggota);
    expect((await invoke(r.getTim, { params: { id: fx.tim.id } })).status).toBe(200);
    expect(invalidatePlanningViews).not.toHaveBeenCalled();
  });
});

describe('Ubah/hapus anggota tim lintas tim (temuan 6)', () => {
  it('anggota milik tim lain → 404 dan data tidak berubah', async () => {
    const target = await prisma.anggotaTim.findFirstOrThrow({ where: { timId: other.tim.id, pegawaiId: other.anggota.id } });
    const params = { id: fx.tim.id, anggotaId: target.id };

    as(fx.ppk);
    expect((await invoke(r.patchAnggota, { method: 'PATCH', params, body: { isKetua: true } })).status).toBe(404);
    expect((await invoke(r.removeAnggota, { method: 'DELETE', params })).status).toBe(404);

    const after = await prisma.anggotaTim.findUniqueOrThrow({ where: { id: target.id } });
    expect(after).toMatchObject({ isKetua: false, deletedAt: null });
  });
});

describe('Scope baca bahan proyek/kegiatan (temuan 5)', () => {
  it('di luar scope proyek → 404; anggota tim proyek → 200', async () => {
    for (const actor of [fx.outsider, other.atasan]) {
      as(actor);
      expect((await invoke(r.listProyekBahan, { params: { id: fx.proyek.id } })).status, actor.role).toBe(404);
      expect((await invoke(r.listKegiatanBahan, { params: { id: fx.kegiatan.id } })).status, actor.role).toBe(404);
    }
    as(fx.anggota);
    expect((await invoke(r.listProyekBahan, { params: { id: fx.proyek.id } })).status).toBe(200);
    expect((await invoke(r.listKegiatanBahan, { params: { id: fx.kegiatan.id } })).status).toBe(200);
  });
});

describe('Kepemilikan bahan (temuan 5 dan 7)', () => {
  const create = async (actor: Actor, scope: 'PERSONAL' | 'UNIT') => {
    as(actor);
    const res = await invoke(r.createBahan, {
      method: 'POST',
      body: { unitKerjaId: fx.unit.id, judul: `Bahan Scope ${scope} ${uniq()}`, url: 'https://example.com/b', scope },
    });
    expect(res.status).toBe(201);
    return res.json.data.id as string;
  };

  it('POST menyimpan ID Pegawai pembuat, sehingga bahan PERSONAL terlihat oleh pembuatnya', async () => {
    const id = await create(fx.anggota, 'PERSONAL');
    expect((await prisma.bahan.findUniqueOrThrow({ where: { id } })).createdById).toBe(fx.anggota.id);

    const list = await invoke(r.listBahan, { path: '/api/v1/bahan?scope=PERSONAL&limit=100' });
    expect(list.json.data.map((b: { id: string }) => b.id)).toContain(id);
    expect((await invoke(r.getBahan, { params: { id } })).status).toBe(200);
  });

  it('bahan PERSONAL milik orang lain tidak terlihat dan tidak bisa diubah/dihapus, termasuk oleh PPK', async () => {
    const id = await create(fx.anggota, 'PERSONAL');
    for (const actor of [fx.outsider, fx.ketua, fx.ppk]) {
      as(actor);
      expect((await invoke(r.getBahan, { params: { id } })).status, actor.role).toBe(404);
      expect((await invoke(r.patchBahan, { method: 'PATCH', params: { id }, body: { judul: 'X' } })).status, actor.role).toBe(404);
      expect((await invoke(r.deleteBahan, { method: 'DELETE', params: { id } })).status, actor.role).toBe(404);
    }
    expect((await prisma.bahan.findUniqueOrThrow({ where: { id } })).deletedAt).toBeNull();
  });

  it('bahan UNIT: pegawai lain dan ketua tim unit lain → 403', async () => {
    const id = await create(fx.anggota, 'UNIT');
    for (const actor of [fx.outsider, fx.atasan, other.ketua]) {
      as(actor);
      expect((await invoke(r.patchBahan, { method: 'PATCH', params: { id }, body: { judul: 'X' } })).status, actor.id).toBe(403);
      expect((await invoke(r.deleteBahan, { method: 'DELETE', params: { id } })).status, actor.id).toBe(403);
    }
    expect((await prisma.bahan.findUniqueOrThrow({ where: { id } })).deletedAt).toBeNull();
  });

  it('bahan UNIT: pembuat, ADMIN_HR, dan ketua tim di unit yang sama boleh mengubah dan menghapus', async () => {
    for (const actor of [fx.anggota, fx.adminHr, fx.ketua]) {
      const id = await create(fx.anggota, 'UNIT');
      as(actor);
      const patched = await invoke(r.patchBahan, { method: 'PATCH', params: { id }, body: { judul: `Diubah ${actor.id}` } });
      expect(patched.status, actor.id).toBe(200);
      expect((await invoke(r.deleteBahan, { method: 'DELETE', params: { id } })).status, actor.id).toBe(204);
    }
  });

  it('bahan yang tidak ada → 404', async () => {
    as(fx.ppk);
    expect((await invoke(r.patchBahan, { method: 'PATCH', params: { id: randomUUID() }, body: { judul: 'X' } })).status).toBe(404);
    expect((await invoke(r.deleteBahan, { method: 'DELETE', params: { id: randomUUID() } })).status).toBe(404);
  });
});
