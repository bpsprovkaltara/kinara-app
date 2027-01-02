import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaBahanRepository } from '@/infrastructure/database/repositories/PrismaBahanRepository';
import { CreateBahanUseCase } from '@/core/use-cases/bahan/CreateBahan';
import {
  createTestHierarchy,
  cleanupTestData,
} from '../utils/test-helpers';

const prisma = new PrismaClient();

describe('Bahan attach proyek & kegiatan', () => {
  let viewer: string;
  let unitKerjaId: string;
  let proyekId: string;
  let kegiatanId: string;
  let bahanId: string;

  beforeAll(async () => {
    await cleanupTestData(prisma);
    const h = await createTestHierarchy(prisma);
    viewer = h.pegawai.id;
    unitKerjaId = h.unitKerja.id;
    proyekId = h.proyek.id;

    const kegiatan = await prisma.kegiatan.create({
      data: {
        proyekId,
        code: 'KEG-01',
        name: 'Kegiatan Uji Bahan',
      },
    });
    kegiatanId = kegiatan.id;

    const repo = new PrismaBahanRepository(prisma);
    const created = await new CreateBahanUseCase(repo).execute({
      unitKerjaId,
      judul: 'Template Laporan',
      url: 'https://example.com/template.pdf',
      tags: ['template'],
    });
    if (!created.ok || !created.value.bahan) throw new Error('setup bahan failed');
    bahanId = created.value.bahan.id;
  });

  afterAll(async () => {
    await prisma.proyekBahan.deleteMany({ where: { bahanId } });
    await prisma.kegiatanBahan.deleteMany({ where: { bahanId } });
    await prisma.bahan.deleteMany({ where: { id: bahanId } });
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('attaches same bahan to proyek and kegiatan', async () => {
    const repo = new PrismaBahanRepository(prisma);

    const proyekLink = await repo.attachToProyek(proyekId, {
      bahanId,
      catatan: 'Referensi proyek',
    });
    expect(proyekLink.bahanId).toBe(bahanId);

    const kegiatanLink = await repo.attachToKegiatan(kegiatanId, {
      bahanId,
      catatan: 'Referensi kegiatan',
    });
    expect(kegiatanLink.bahanId).toBe(bahanId);

    const proyekList = await repo.listByProyek(proyekId, viewer);
    const kegiatanList = await repo.listByKegiatan(kegiatanId, viewer);
    expect(proyekList).toHaveLength(1);
    expect(kegiatanList).toHaveLength(1);

    await repo.detachFromProyek(proyekId, bahanId);
    await repo.detachFromKegiatan(kegiatanId, bahanId);
    expect(await repo.listByProyek(proyekId, viewer)).toHaveLength(0);
    expect(await repo.listByKegiatan(kegiatanId, viewer)).toHaveLength(0);
  });

  it('reuses library bahan across two proyek', async () => {
    const repo = new PrismaBahanRepository(prisma);
    const h = await createTestHierarchy(prisma);
    const proyek2 = await prisma.proyek.create({
      data: {
        rkKetuaId: h.rkKetua.id,
        code: `PRJ-TEST-02-${Date.now()}`,
        name: 'Proyek Kedua',
        status: 'DRAFT',
        pics: { create: { pegawaiId: h.pegawai.id, isPrimary: true } },
      },
    });

    await repo.attachToProyek(proyekId, { bahanId });
    await repo.attachToProyek(proyek2.id, { bahanId });

    const bahanCount = await prisma.bahan.count({ where: { id: bahanId, deletedAt: null } });
    expect(bahanCount).toBe(1);
    expect((await repo.listByProyek(proyekId, viewer)).length).toBeGreaterThan(0);
    expect((await repo.listByProyek(proyek2.id, viewer)).length).toBeGreaterThan(0);

    await prisma.proyekBahan.deleteMany({ where: { proyekId: proyek2.id } });
    await prisma.proyekPIC.deleteMany({ where: { proyekId: proyek2.id } });
    await prisma.proyek.delete({ where: { id: proyek2.id } });
  });
});
