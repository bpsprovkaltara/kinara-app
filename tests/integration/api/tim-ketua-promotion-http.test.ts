/**
 * Promosi ketua tim (POST/PATCH keanggotaan dengan `isKetua: true`) dan ubah
 * status pada tim yang dihapus (issue #58, review independen).
 *
 * Menjadikan seseorang ketua punya efek samping di luar barisnya sendiri:
 * ketua lama diturunkan. Efek itu harus atomik dengan penulisan keanggotaannya
 * — tim yang terhapus (atau terhapus di tengah jalan) tidak boleh meninggalkan
 * ketua lama yang sudah diturunkan. `Pegawai.role` tidak pernah berubah karena
 * status ketua hanya dibaca dari keanggotaan tim (ADR 0010). Auth di-mock, PostgreSQL asli, dua koneksi dengan gerbang
 * eksplisit untuk balapan (tanpa `sleep`, TESTING.md §0.4).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { addTeamMembership, removeTeamMembership } from '@/application/services/team-membership-writer';
import { createActor, createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { createTestTim } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { createGate, settledOrBlocked } from '../../utils/pg-lock-wait';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  const detail = await import('@/app/api/v1/tim/[id]/route');
  const anggota = await import('@/app/api/v1/tim/[id]/anggota/route');
  const anggotaDetail = await import('@/app/api/v1/tim/[id]/anggota/[anggotaId]/route');
  const anggotaStatus = await import('@/app/api/v1/tim/[id]/anggota/[anggotaId]/status/route');
  Object.assign(r, {
    deleteTim: detail.DELETE,
    addAnggota: anggota.POST,
    patchAnggota: anggotaDetail.PATCH,
    patchStatus: anggotaStatus.PATCH,
  });
  fx = await createOrgFixture(prisma, 'Promosi Ketua');
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

const roleOf = async (pegawaiId: string) => (await prisma.pegawai.findUniqueOrThrow({ where: { id: pegawaiId } })).role;
const isKetuaOf = async (anggotaTimId: string) => (await prisma.anggotaTim.findUniqueOrThrow({ where: { id: anggotaTimId } })).isKetua;
const changeCount = (timId: string) => prisma.syncTimMembershipChange.count({ where: { timId } });
const changeTypes = async (anggotaTimId: string) =>
  (await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId }, orderBy: { cursor: 'asc' } })).map((e) => e.changeType);

/** Tim baru; `denganKetua` menambah ketua lama (role PEGAWAI; ketua dibaca dari keanggotaan). */
async function setupTim(denganKetua: boolean) {
  const tim = await createTestTim(prisma, { unitKerjaId: fx.unit.id });
  const calon = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
  const calonRow = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: calon.id });
  let ketuaLama: { actor: Actor; anggotaId: string } | null = null;
  if (denganKetua) {
    const actor = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    ketuaLama = { actor, anggotaId: (await addTeamMembership(prisma, { timId: tim.id, pegawaiId: actor.id, isKetua: true })).id };
  }
  return { tim, calon, calonAnggotaId: calonRow.id, ketuaLama };
}

async function hapusTimLewatRoute(timId: string) {
  as(fx.kepala);
  expect((await invoke(r.deleteTim, { method: 'DELETE', params: { id: timId } })).status).toBe(200);
}

/** Tahan hapus tim (belum commit) di koneksi lain sampai `lepas()` dipanggil; hasilnya promise commit. */
async function tahanHapusTim(timId: string) {
  const prismaHapus = new PrismaClient();
  const wrote = createGate();
  const release = createGate();
  const tx = prismaHapus.$transaction(async (t) => {
    await t.tim.update({ where: { id: timId }, data: { deletedAt: new Date() } });
    wrote.open();
    await release.opened;
  }, { timeout: 20_000, maxWait: 20_000 });
  await wrote.opened;
  return {
    lepas: async () => {
      release.open();
      await tx;
      await prismaHapus.$disconnect();
    },
  };
}

describe('promosi ketua lewat route — kasus normal (perilaku yang dipertahankan)', () => {
  it('POST isKetua: ketua lama turun (UBAH_PERAN), anggota baru jadi ketua (TAMBAH), role keduanya tetap PEGAWAI', async () => {
    const { tim, ketuaLama } = await setupTim(true);
    const baru = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    as(fx.kepala);

    const res = await invoke(r.addAnggota, { method: 'POST', params: { id: tim.id }, body: { pegawaiId: baru.id, isKetua: true } });

    expect(res.status).toBe(201);
    expect(await isKetuaOf(ketuaLama!.anggotaId)).toBe(false);
    expect(await roleOf(baru.id)).toBe('PEGAWAI');
    expect(await roleOf(ketuaLama!.actor.id)).toBe('PEGAWAI');
    expect(await changeTypes(ketuaLama!.anggotaId)).toEqual(['UBAH_PERAN']);
    const baruRow = await prisma.anggotaTim.findFirstOrThrow({ where: { timId: tim.id, pegawaiId: baru.id } });
    expect(baruRow.isKetua).toBe(true);
    expect(await changeTypes(baruRow.id)).toEqual(['TAMBAH']);
  });

  it('PATCH isKetua: ketua lama turun (UBAH_PERAN), anggota terpilih jadi ketua (UBAH_PERAN), role tetap PEGAWAI', async () => {
    const { tim, calon, calonAnggotaId, ketuaLama } = await setupTim(true);
    as(fx.kepala);

    const res = await invoke(r.patchAnggota, { method: 'PATCH', params: { id: tim.id, anggotaId: calonAnggotaId }, body: { isKetua: true } });

    expect(res.status).toBe(200);
    expect(await isKetuaOf(ketuaLama!.anggotaId)).toBe(false);
    expect(await isKetuaOf(calonAnggotaId)).toBe(true);
    expect(await roleOf(calon.id)).toBe('PEGAWAI');
    expect(await changeTypes(ketuaLama!.anggotaId)).toEqual(['UBAH_PERAN']);
    expect(await changeTypes(calonAnggotaId)).toEqual(['UBAH_PERAN']);
  });
});

describe.each([
  ['tanpa ketua lain', false],
  ['dengan ketua lain', true],
])('PATCH isKetua pada tim yang sudah dihapus (%s)', (_label, denganKetua) => {
  it('404, role pegawai TIDAK berubah, ketua lama tetap ketua, tidak ada entri changes baru', async () => {
    const { tim, calon, calonAnggotaId, ketuaLama } = await setupTim(denganKetua);
    await hapusTimLewatRoute(tim.id);
    const changesSebelum = await changeCount(tim.id);
    as(fx.kepala);

    const res = await invoke(r.patchAnggota, { method: 'PATCH', params: { id: tim.id, anggotaId: calonAnggotaId }, body: { isKetua: true } });

    expect(res.status).toBe(404);
    expect(await roleOf(calon.id)).toBe('PEGAWAI');
    expect(await isKetuaOf(calonAnggotaId)).toBe(false);
    expect(ketuaLama ? await isKetuaOf(ketuaLama.anggotaId) : true).toBe(true);
    expect(await changeCount(tim.id)).toBe(changesSebelum);
  });
});

describe('balapan: hapus tim belum commit saat promosi ketua sudah lolos pra-cek route', () => {
  it.each([
    ['tanpa ketua lain', false],
    ['dengan ketua lain', true],
  ])('POST isKetua (%s) → 404, role pegawai baru tetap, ketua lama tetap, tanpa keanggotaan/entri changes', async (_label, denganKetua) => {
    const { tim, ketuaLama } = await setupTim(denganKetua);
    const baru = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const changesSebelum = await changeCount(tim.id);
    const hapus = await tahanHapusTim(tim.id);
    try {
      as(fx.kepala);
      const post = invoke(r.addAnggota, { method: 'POST', params: { id: tim.id }, body: { pegawaiId: baru.id, isKetua: true } });
      expect(await settledOrBlocked(prisma, post)).toBe('blocked');
      await hapus.lepas();
      const res = await post;

      expect(res.status).toBe(404);
      expect(await roleOf(baru.id)).toBe('PEGAWAI');
      expect(ketuaLama ? await isKetuaOf(ketuaLama.anggotaId) : true).toBe(true);
      expect(await prisma.anggotaTim.count({ where: { timId: tim.id, pegawaiId: baru.id } })).toBe(0);
      expect(await changeCount(tim.id)).toBe(changesSebelum);
    } finally {
      await hapus.lepas().catch(() => undefined);
    }
  }, 30_000);

  it.each([
    ['tanpa ketua lain', false],
    ['dengan ketua lain', true],
  ])('PATCH isKetua (%s) → 404, role pegawai tetap, ketua lama tetap', async (_label, denganKetua) => {
    const { tim, calon, calonAnggotaId, ketuaLama } = await setupTim(denganKetua);
    const changesSebelum = await changeCount(tim.id);
    const hapus = await tahanHapusTim(tim.id);
    try {
      as(fx.kepala);
      const patch = invoke(r.patchAnggota, { method: 'PATCH', params: { id: tim.id, anggotaId: calonAnggotaId }, body: { isKetua: true } });
      expect(await settledOrBlocked(prisma, patch)).toBe('blocked');
      await hapus.lepas();
      const res = await patch;

      expect(res.status).toBe(404);
      expect(await roleOf(calon.id)).toBe('PEGAWAI');
      expect(await isKetuaOf(calonAnggotaId)).toBe(false);
      expect(ketuaLama ? await isKetuaOf(ketuaLama.anggotaId) : true).toBe(true);
      expect(await changeCount(tim.id)).toBe(changesSebelum);
    } finally {
      await hapus.lepas().catch(() => undefined);
    }
  }, 30_000);
});

describe('PATCH .../status pada tim yang sudah dihapus: tim terhapus → 404 lebih dulu dari keanggotaan berakhir → 409', () => {
  it('keanggotaan yang sudah berakhir pada tim terhapus → 404 (bukan 409)', async () => {
    const { tim, calonAnggotaId } = await setupTim(false);
    await removeTeamMembership(prisma, calonAnggotaId);
    await hapusTimLewatRoute(tim.id);
    as(fx.kepala);

    const res = await invoke(r.patchStatus, { method: 'PATCH', params: { id: tim.id, anggotaId: calonAnggotaId }, body: { status: 'TIDAK_AKTIF' } });

    expect(res.status).toBe(404);
    expect((await prisma.anggotaTim.findUniqueOrThrow({ where: { id: calonAnggotaId } })).status).toBe('SESUAI');
  });

  it('keanggotaan aktif pada tim terhapus → 404', async () => {
    const { tim, calonAnggotaId } = await setupTim(false);
    await hapusTimLewatRoute(tim.id);
    as(fx.kepala);

    const res = await invoke(r.patchStatus, { method: 'PATCH', params: { id: tim.id, anggotaId: calonAnggotaId }, body: { status: 'TIDAK_AKTIF' } });

    expect(res.status).toBe(404);
  });

  it('keanggotaan berakhir pada tim yang MASIH aktif tetap → 409', async () => {
    const { tim, calonAnggotaId } = await setupTim(false);
    await removeTeamMembership(prisma, calonAnggotaId);
    as(fx.kepala);

    const res = await invoke(r.patchStatus, { method: 'PATCH', params: { id: tim.id, anggotaId: calonAnggotaId }, body: { status: 'TIDAK_AKTIF' } });

    expect(res.status).toBe(409);
  });

  it('balapan: hapus tim belum commit saat ubah status keanggotaan berakhir sudah lolos → 404 (bukan 409)', async () => {
    const { tim, calonAnggotaId } = await setupTim(false);
    await removeTeamMembership(prisma, calonAnggotaId);
    const hapus = await tahanHapusTim(tim.id);
    try {
      as(fx.kepala);
      const patch = invoke(r.patchStatus, { method: 'PATCH', params: { id: tim.id, anggotaId: calonAnggotaId }, body: { status: 'TIDAK_AKTIF' } });
      expect(await settledOrBlocked(prisma, patch)).toBe('blocked');
      await hapus.lepas();

      expect((await patch).status).toBe(404);
    } finally {
      await hapus.lepas().catch(() => undefined);
    }
  }, 30_000);
});

describe('rollback: kegagalan di tengah promosi ketua membatalkan SEMUA efeknya (role, ketua lama, keanggotaan, entri changes)', () => {
  /** Klien yang menggagalkan penulisan entri changes ke-`ke` (1-based) — setelah tulisan baris, sebelum commit. */
  function gagalDiEntriKe(ke: number): PrismaClient {
    let hitungan = 0;
    return prisma.$extends({
      query: {
        syncTimMembershipChange: {
          create: async ({ args, query }: { args: unknown; query: (a: unknown) => Promise<unknown> }) => {
            hitungan += 1;
            if (hitungan === ke) throw new Error('gagal disengaja: entri changes');
            return query(args);
          },
        },
      },
    } as never) as unknown as PrismaClient;
  }

  it('create isKetua: entri TAMBAH gagal → role tetap, ketua lama tetap ketua, tanpa keanggotaan baru', async () => {
    const { tim, ketuaLama } = await setupTim(true);
    const baru = await createActor(prisma, fx.unitKerja, 'PEGAWAI');

    await expect(
      new PrismaAnggotaTimRepository(gagalDiEntriKe(2)).create({ timId: tim.id, pegawaiId: baru.id, isKetua: true }),
    ).rejects.toThrow('gagal disengaja');

    expect(await roleOf(baru.id)).toBe('PEGAWAI');
    expect(await isKetuaOf(ketuaLama!.anggotaId)).toBe(true);
    expect(await prisma.anggotaTim.count({ where: { timId: tim.id, pegawaiId: baru.id } })).toBe(0);
    expect(await changeCount(tim.id)).toBe(0);
  });

  it('update isKetua: entri UBAH_PERAN anggota gagal → role tetap, ketua lama tetap ketua, anggota bukan ketua', async () => {
    const { tim, calon, calonAnggotaId, ketuaLama } = await setupTim(true);

    await expect(
      new PrismaAnggotaTimRepository(gagalDiEntriKe(2)).update(calonAnggotaId, { isKetua: true }),
    ).rejects.toThrow('gagal disengaja');

    expect(await roleOf(calon.id)).toBe('PEGAWAI');
    expect(await isKetuaOf(calonAnggotaId)).toBe(false);
    expect(await isKetuaOf(ketuaLama!.anggotaId)).toBe(true);
    expect(await changeCount(tim.id)).toBe(0);
  });
});
