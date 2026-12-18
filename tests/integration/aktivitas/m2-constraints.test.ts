/**
 * Integration M2: constraint database aktivitas belum tertaut (kinara_test).
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { cleanupTestData } from '../../utils/test-helpers';
import {
  createM2Base,
  createM2Pegawai,
  createM2RkGraph,
  createM2Siklus,
  createM2Tim,
} from './m2-fixture';

const prisma = new PrismaClient();
let unitKerja: { id: string; code: string; name: string };
let ownerId: string;
let otherId: string;
let rkAnggotaId: string;
let kegiatanId: string;
let siklusId: string;

beforeAll(async () => {
  await cleanupTestData(prisma);
  const base = await createM2Base(prisma);
  unitKerja = base.unitKerja;
  const owner = await createM2Pegawai(prisma, unitKerja);
  const other = await createM2Pegawai(prisma, unitKerja);
  ownerId = owner.id;
  otherId = other.id;
  const tim = await createM2Tim(prisma, unitKerja.id, base.periode.id, [
    { pegawaiId: owner.id, isKetua: true },
  ]);
  const graph = await createM2RkGraph(prisma, {
    timId: tim.id,
    unitKerjaId: unitKerja.id,
    periodeId: base.periode.id,
    anggotaPegawaiId: owner.id,
  });
  rkAnggotaId = graph.rkAnggotaId;
  kegiatanId = graph.kegiatanId;
  siklusId = (await createM2Siklus(prisma, tim.id, base.periode.id)).id;
});

afterAll(async () => {
  await cleanupTestData(prisma);
  await prisma.$disconnect();
});

describe('M2 constraint aktivitas belum tertaut', () => {
  it('menerima aktivitas belum tertaut yang punya pemilik', async () => {
    const row = await prisma.aktivitas.create({
      data: { pegawaiId: ownerId, code: 'CTT-0001', name: 'Catatan Test M2 ok' },
    });
    expect(row.rkAnggotaId).toBeNull();
    expect(row.pegawaiId).toBe(ownerId);
  });

  it('menolak aktivitas tanpa RK dan tanpa pemilik', async () => {
    await expect(
      Promise.resolve(
        prisma.aktivitas.create({ data: { code: 'CTT-0099', name: 'Catatan Test M2 yatim' } })
      ),
    ).rejects.toThrow(/aktivitas_owner_required_chk/);
  });

  it('menolak aktivitas belum tertaut yang memiliki Kegiatan', async () => {
    await expect(
      Promise.resolve(
        prisma.aktivitas.create({
          data: { pegawaiId: ownerId, kegiatanId, code: 'CTT-0098', name: 'Catatan Test M2 kegiatan' },
        })
      ),
    ).rejects.toThrow(/aktivitas_unlinked_no_kegiatan_chk/);
  });

  it('menolak aktivitas belum tertaut yang masuk siklus', async () => {
    await expect(
      Promise.resolve(
        prisma.aktivitas.create({
          data: { pegawaiId: ownerId, siklusId, code: 'CTT-0097', name: 'Catatan Test M2 siklus' },
        })
      ),
    ).rejects.toThrow(/aktivitas_unlinked_no_siklus_chk/);
  });

  it('kode CTT- unik per pemilik untuk baris aktif, bebas untuk pemilik lain dan setelah soft delete', async () => {
    const first = await prisma.aktivitas.create({
      data: { pegawaiId: ownerId, code: 'CTT-0500', name: 'Catatan Test M2 dup 1' },
    });
    await expect(
      Promise.resolve(
        prisma.aktivitas.create({
          data: { pegawaiId: ownerId, code: 'CTT-0500', name: 'Catatan Test M2 dup 2' },
        })
      ),
    ).rejects.toThrow(/Unique constraint/);
    await expect(
      Promise.resolve(
        prisma.aktivitas.create({
          data: { pegawaiId: otherId, code: 'CTT-0500', name: 'Catatan Test M2 lain' },
        })
      ),
    ).resolves.toBeTruthy();

    await prisma.aktivitas.update({ where: { id: first.id }, data: { deletedAt: new Date() } });
    await expect(
      Promise.resolve(
        prisma.aktivitas.create({
          data: { pegawaiId: ownerId, code: 'CTT-0500', name: 'Catatan Test M2 dup 3' },
        })
      ),
    ).resolves.toBeTruthy();
  });

  it('partial unique CTT- tidak berlaku untuk aktivitas tertaut', async () => {
    await prisma.aktivitas.create({
      data: { pegawaiId: ownerId, code: 'CTT-0600', name: 'Catatan Test M2 tanpa RK' },
    });
    await expect(
      Promise.resolve(
        prisma.aktivitas.create({
          data: { rkAnggotaId, pegawaiId: ownerId, code: 'CTT-0600', name: 'Aktivitas Test M2 tertaut' },
        })
      ),
    ).resolves.toBeTruthy();
  });

  it('menolak hard delete RK Anggota yang masih punya aktivitas', async () => {
    const akt = await prisma.aktivitas.create({
      data: { rkAnggotaId, code: 'AKT-90', name: 'Aktivitas Test M2 restrict' },
    });
    await expect(Promise.resolve(prisma.rKAnggota.delete({ where: { id: rkAnggotaId } }))).rejects.toThrow();
    expect(await prisma.aktivitas.count({ where: { id: akt.id } })).toBe(1);
  });

  it('menolak hard delete Pegawai pemilik aktivitas belum tertaut', async () => {
    const owner2 = await createM2Pegawai(prisma, unitKerja);
    const akt = await prisma.aktivitas.create({
      data: { pegawaiId: owner2.id, code: 'CTT-0001', name: 'Catatan Test M2 restrict pegawai' },
    });
    await expect(Promise.resolve(prisma.pegawai.delete({ where: { id: owner2.id } }))).rejects.toThrow();
    expect(await prisma.aktivitas.count({ where: { id: akt.id } })).toBe(1);
  });
});
