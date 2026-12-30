/**
 * HTTP Pegawai — create/detail/update/delete, reset password, dan toggle aktif
 * lewat route handler, termasuk mode MENARA_READ_ONLY.
 */
import { randomUUID } from 'crypto';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, uniq, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const passwordHasher = new BunPasswordHasher();

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

function formPayload(overrides: Record<string, unknown> = {}) {
  return {
    nip: `99${Date.now().toString().slice(-16)}`.slice(0, 18).padEnd(18, '0'),
    namaLengkap: 'Pegawai HTTP Form',
    jabatan: 'Kepala Dinas',
    jenisJabatan: 'JPT',
    golongan: 'IV/b',
    status: 'AKTIF',
    role: 'PEGAWAI',
    unitKerjaId: fx.unit.id,
    tanggalMasuk: '2020-01-01',
    ...overrides,
  };
}

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  const list = await import('@/app/api/v1/pegawai/route');
  const detail = await import('@/app/api/v1/pegawai/[id]/route');
  Object.assign(r, {
    create: list.POST,
    get: detail.GET, patch: detail.PATCH, delete: detail.DELETE,
    resetPassword: (await import('@/app/api/v1/pegawai/[id]/reset-password/route')).PATCH,
    toggleActive: (await import('@/app/api/v1/pegawai/[id]/toggle-active/route')).PATCH,
  });
  fx = await createOrgFixture(prisma, 'Pegawai');
});

afterEach(() => {
  delete process.env.MENARA_READ_ONLY;
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('POST /api/v1/pegawai', () => {
  it('hanya Kepala/Bagian Umum; payload divalidasi termasuk kecocokan jabatan-golongan', async () => {
    const body = formPayload({ email: `test-${uniq()}@example.com`, password: 'Rahasia123!' });

    as(null);
    expect((await invoke(r.create, { method: 'POST', body })).status).toBe(401);
    as(fx.atasan);
    expect((await invoke(r.create, { method: 'POST', body })).status).toBe(403);

    as(fx.umum);
    const mismatch = await invoke(r.create, { method: 'POST', body: { ...body, golongan: 'II/a' } });
    expect(mismatch.status).toBe(400);
    expect((await invoke(r.create, { method: 'POST', body: { ...body, email: 'bukan-email' } })).status).toBe(400);

    const res = await invoke(r.create, { method: 'POST', body });
    expect(res.status).toBe(201);
    expect(res.json.data).toMatchObject({ nip: body.nip, namaLengkap: 'Pegawai HTTP Form', role: 'PEGAWAI' });
  });

  it('ditolak saat MENARA_READ_ONLY aktif', async () => {
    process.env.MENARA_READ_ONLY = 'true';
    as(fx.kepala);
    const res = await invoke(r.create, { method: 'POST', body: formPayload({ email: `test-${uniq()}@example.com`, password: 'Rahasia123!' }) });
    expect(res.status).toBe(403);
  });
});

describe('GET/PATCH/DELETE /api/v1/pegawai/[id]', () => {
  it('detail hanya untuk Kepala/Bagian Umum', async () => {
    as(null);
    expect((await invoke(r.get, { params: { id: fx.anggota.id } })).status).toBe(401);
    as(fx.atasan);
    expect((await invoke(r.get, { params: { id: fx.anggota.id } })).status).toBe(403);
    as(fx.kepala);
    expect((await invoke(r.get, { params: { id: randomUUID() } })).status).toBe(404);
    const res = await invoke(r.get, { params: { id: fx.anggota.id } });
    expect(res.status).toBe(200);
    expect(res.json.data.id).toBe(fx.anggota.id);
  });

  it('update penuh di mode normal; mode read-only hanya menerima role/atasanId', async () => {
    const target = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const params = { id: target.id };

    as(null);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: {} })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: {} })).status).toBe(403);

    as(fx.umum);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: { namaLengkap: 'X' } })).status).toBe(400);
    const full = await invoke(r.patch, { method: 'PATCH', params, body: formPayload({ nip: target.nip, namaLengkap: 'Pegawai HTTP Diubah' }) });
    expect(full.status).toBe(200);
    expect(full.json.data.namaLengkap).toBe('Pegawai HTTP Diubah');

    process.env.MENARA_READ_ONLY = 'true';
    const profil = await invoke(r.patch, { method: 'PATCH', params, body: { namaLengkap: 'Tidak Boleh' } });
    expect(profil.status).toBe(400);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: {} })).status).toBe(400);
    const lokal = await invoke(r.patch, { method: 'PATCH', params, body: { role: 'UMUM', atasanId: fx.atasan.id } });
    expect(lokal.status).toBe(200);
    expect(lokal.json.data).toMatchObject({ role: 'UMUM', atasanId: fx.atasan.id });
    // ATASAN bukan role lagi (ketua tim dibaca dari keanggotaan tim).
    expect((await invoke(r.patch, { method: 'PATCH', params, body: { role: 'ATASAN' } })).status).toBe(400);
  });

  it('delete: soft delete di mode normal, ditolak di mode read-only', async () => {
    const target = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const params = { id: target.id };

    as(null);
    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(403);

    as(fx.kepala);
    process.env.MENARA_READ_ONLY = 'true';
    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(403);
    delete process.env.MENARA_READ_ONLY;

    expect((await invoke(r.delete, { method: 'DELETE', params: { id: randomUUID() } })).status).toBe(404);
    const res = await invoke(r.delete, { method: 'DELETE', params });
    expect(res.status).toBe(200);
    expect((await prisma.pegawai.findUnique({ where: { id: target.id } }))?.deletedAt).toBeInstanceOf(Date);
  });
});

describe('Reset password dan toggle aktif', () => {
  it('reset password menyimpan hash baru; password lemah ditolak, pegawai tak ada/terhapus 404', async () => {
    const target = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const params = { id: target.id };

    as(null);
    expect((await invoke(r.resetPassword, { method: 'PATCH', params, body: {} })).status).toBe(401);
    as(fx.atasan);
    expect((await invoke(r.resetPassword, { method: 'PATCH', params, body: { newPassword: 'Baru1234!' } })).status).toBe(403);

    as(fx.umum);
    expect((await invoke(r.resetPassword, { method: 'PATCH', params, body: { newPassword: 'lemah' } })).status).toBe(400);
    expect((await invoke(r.resetPassword, { method: 'PATCH', params: { id: randomUUID() }, body: { newPassword: 'Baru1234!' } })).status).toBe(404);

    const res = await invoke(r.resetPassword, { method: 'PATCH', params, body: { newPassword: 'Baru1234!' } });
    expect(res.status).toBe(200);
    const user = await prisma.user.findUnique({ where: { id: target.userId } });
    expect(await passwordHasher.verify('Baru1234!', user!.password!)).toBe(true);

    // Soft delete: pegawai terhapus tidak ditemukan oleh repository.
    await prisma.pegawai.update({ where: { id: target.id }, data: { deletedAt: new Date() } });
    expect((await invoke(r.resetPassword, { method: 'PATCH', params, body: { newPassword: 'Baru1234!' } })).status).toBe(404);
  });

  it('toggle aktif mengubah status user; body invalid ditolak, pegawai tak ada/terhapus 404', async () => {
    const target = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const params = { id: target.id };

    as(null);
    expect((await invoke(r.toggleActive, { method: 'PATCH', params, body: {} })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.toggleActive, { method: 'PATCH', params, body: { isActive: false } })).status).toBe(403);

    as(fx.kepala);
    expect((await invoke(r.toggleActive, { method: 'PATCH', params, body: { isActive: 'tidak' } })).status).toBe(400);
    expect((await invoke(r.toggleActive, { method: 'PATCH', params: { id: randomUUID() }, body: { isActive: false } })).status).toBe(404);

    const off = await invoke(r.toggleActive, { method: 'PATCH', params, body: { isActive: false } });
    expect(off.status).toBe(200);
    expect((await prisma.user.findUnique({ where: { id: target.userId } }))?.isActive).toBe(false);

    await prisma.pegawai.update({ where: { id: target.id }, data: { deletedAt: new Date() } });
    expect((await invoke(r.toggleActive, { method: 'PATCH', params, body: { isActive: true } })).status).toBe(404);
  });
});

describe('Super Admin (ADR 0013)', () => {
  /** Jalankan `fn` saat hanya `keep` yang Super Admin aktif; akun seed dipulihkan sesudahnya. */
  async function withOnly(keep: Actor[], fn: () => Promise<void>) {
    const others = await prisma.pegawai.findMany({
      where: { role: 'SUPER_ADMIN', status: { in: ['AKTIF', 'CUTI'] }, deletedAt: null, id: { notIn: keep.map((actor) => actor.id) } },
      select: { id: true },
    });
    const where = { id: { in: others.map((row) => row.id) } };
    await prisma.pegawai.updateMany({ where, data: { status: 'NON_AKTIF' } });
    try {
      await fn();
    } finally {
      await prisma.pegawai.updateMany({ where, data: { status: 'AKTIF' } });
    }
  }

  it('Kepala dan Bagian Umum tidak bisa memberi role atau menyentuh akun Super Admin', async () => {
    const target = await createActor(prisma, fx.unitKerja, 'SUPER_ADMIN');
    const pegawai = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const before = await prisma.user.findUniqueOrThrow({ where: { id: target.userId } });
    const params = { id: target.id };

    for (const actor of [fx.kepala, fx.umum]) {
      as(actor);
      const create = formPayload({ email: `test-${uniq()}@example.com`, password: 'Rahasia123!', role: 'SUPER_ADMIN' });
      expect((await invoke(r.create, { method: 'POST', body: create })).status).toBe(403);
      expect((await invoke(r.patch, { method: 'PATCH', params, body: formPayload({ nip: target.nip }) })).status).toBe(403);
      expect((await invoke(r.toggleActive, { method: 'PATCH', params, body: { isActive: false } })).status).toBe(403);
      expect((await invoke(r.resetPassword, { method: 'PATCH', params, body: { newPassword: 'Rahasia123!' } })).status).toBe(403);
      expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(403);

      process.env.MENARA_READ_ONLY = 'true';
      expect((await invoke(r.patch, { method: 'PATCH', params, body: { role: 'PEGAWAI' } })).status).toBe(403);
      expect((await invoke(r.patch, { method: 'PATCH', params: { id: pegawai.id }, body: { role: 'SUPER_ADMIN' } })).status).toBe(403);
      delete process.env.MENARA_READ_ONLY;
    }

    expect(await prisma.user.findUniqueOrThrow({ where: { id: target.userId } })).toEqual(before);
    expect((await prisma.pegawai.findUniqueOrThrow({ where: { id: target.id } })).role).toBe('SUPER_ADMIN');
    expect((await prisma.pegawai.findUniqueOrThrow({ where: { id: pegawai.id } })).role).toBe('PEGAWAI');
  });

  it('Super Admin memberi dan mencabut role, juga saat data pegawai dikelola Menara', async () => {
    const admin = await createActor(prisma, fx.unitKerja, 'SUPER_ADMIN');
    const pegawai = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const params = { id: pegawai.id };
    as(admin);
    process.env.MENARA_READ_ONLY = 'true';
    for (const role of ['SUPER_ADMIN', 'PEGAWAI']) {
      const res = await invoke(r.patch, { method: 'PATCH', params, body: { role } });
      expect(res.status).toBe(200);
      expect(res.json.data.role).toBe(role);
    }
  });

  it.each(['AKTIF', 'CUTI'] as const)('Super Admin %s terakhir tidak bisa dihapus, dinonaktifkan, atau diganti role-nya', async (statusSemula) => {
    const admin = await createActor(prisma, fx.unitKerja, 'SUPER_ADMIN');
    const params = { id: admin.id };
    await withOnly([admin], async () => {
      as(admin);
      await prisma.pegawai.update({ where: { id: admin.id }, data: { status: statusSemula } });
      const status = await invoke(r.patch, { method: 'PATCH', params, body: formPayload({ nip: admin.nip, role: 'SUPER_ADMIN', status: 'PENSIUN' }) });
      expect(status.status).toBe(409);
      expect(status.json.code).toBe('CONFLICT');
      expect((await invoke(r.toggleActive, { method: 'PATCH', params, body: { isActive: false } })).status).toBe(409);
      expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(409);
      process.env.MENARA_READ_ONLY = 'true';
      expect((await invoke(r.patch, { method: 'PATCH', params, body: { role: 'PEGAWAI' } })).status).toBe(409);
      delete process.env.MENARA_READ_ONLY;

      const row = await prisma.pegawai.findUniqueOrThrow({ where: { id: admin.id }, include: { user: true } });
      expect(row).toMatchObject({ role: 'SUPER_ADMIN', status: statusSemula, deletedAt: null, user: { isActive: true } });

      const cuti = await invoke(r.patch, { method: 'PATCH', params, body: formPayload({ nip: admin.nip, role: 'SUPER_ADMIN', status: 'CUTI' }) });
      expect(cuti.status).toBe(200);
    });
  });

  it('dua Super Admin yang saling mencabut bersamaan tetap menyisakan satu', async () => {
    const a = await createActor(prisma, fx.unitKerja, 'SUPER_ADMIN');
    const b = await createActor(prisma, fx.unitKerja, 'SUPER_ADMIN');
    await withOnly([a, b], async () => {
      as(a);
      const results = await Promise.all([a, b].map((actor) =>
        invoke(r.toggleActive, { method: 'PATCH', params: { id: actor.id }, body: { isActive: false } })));
      expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    });
  });
});
