import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';
import { seedJabatanKipapp } from '../../../prisma/seeds/jabatan-kipapp-mapping';
import { seedWilayahKaltara } from '../../../prisma/seeds/wilayah-kaltara';
import { seedMenaraEmployees } from './seed-menara-employees';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();
const service = createKipappImportService({ prisma, invalidateCaches: async () => undefined });
const fixturePath = join(process.cwd(), 'tests/fixtures/kipapp/contoh_tim2.json');

describe('KIPAPP import tim_matriks', () => {
  beforeAll(async () => {
    await seedWilayahKaltara(prisma);
    await seedJabatanKipapp(prisma);
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    await seedMenaraEmployees(prisma, payload.flatMap((entry: { anggota: Array<{ pegawaiid: string; nipbaru?: string; nama: string }> }) => entry.anggota));
    await prisma.kipappRawPayload.deleteMany({
      where: { scope: 'tim_matriks', externalKey: 'contoh_tim2' },
    });
    await prisma.kipappImportBatch.deleteMany({
      where: { source: 'test', scope: 'tim_matriks', payloads: { none: {} } },
    });
  });

  afterAll(async () => {
    // Import membuat periode/tim/proyek/pegawai bernama data nyata (tanpa penanda
    // test) sehingga cleanupTestData tidak menyentuhnya; kosongkan agar tidak
    // bocor ke file test berikutnya dalam run yang sama.
    await deleteAllTestData(prisma);
    await prisma.$disconnect();
  });

  it('imports contoh_tim2.json and binds existing Menara pegawai into tim + rk ketua', async () => {
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    const result = await service.importPayload({
      scope: 'tim_matriks',
      source: 'test',
      payload,
      externalKey: 'contoh_tim2',
    });

    expect(result.status).not.toBe('ERROR');
    expect(result.status).toBe('OK');
    expect(result.counters.inserted + result.counters.updated + result.counters.skipped).toBeGreaterThan(0);

    const tim = await prisma.tim.findFirst({
      where: { kipappTimId: '61088', deletedAt: null },
      include: { anggota: { where: { deletedAt: null } } },
    });
    expect(tim).toBeTruthy();
    expect(tim!.anggota.length).toBeGreaterThanOrEqual(1);

    const rkCount = await prisma.rKKetua.count({
      where: { deletedAt: null, kipappRkKetuaId: { not: null } },
    });
    expect(rkCount).toBeGreaterThan(0);
    const bound = await prisma.pegawai.findFirst({ where: { kipappPegawaiId: '119403' } });
    expect(bound).toMatchObject({ nip: '197712082000121002', menaraPegawaiId: 'test-menara-197712082000121002' });

    const duplicate = await service.importPayload({
      scope: 'tim_matriks',
      source: 'test',
      payload,
      externalKey: 'contoh_tim2',
    });
    // Raw identik dipakai ulang dan dievaluasi ulang: tidak ada baris baru.
    expect(duplicate).toMatchObject({ reused: true, rawPayloadId: result.rawPayloadId });
    expect(duplicate.counters.inserted).toBe(0);
  });
});
