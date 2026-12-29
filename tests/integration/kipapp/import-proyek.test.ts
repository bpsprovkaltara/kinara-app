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
const fixturePath = join(process.cwd(), 'tests/fixtures/kipapp/proyek-sample.json');

describe('KIPAPP import proyek', () => {
  beforeAll(async () => {
    await seedWilayahKaltara(prisma);
    await seedJabatanKipapp(prisma);
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    await seedMenaraEmployees(prisma, payload.flatMap((entry: { anggota: Array<{ pegawaiid: string; nipbaru?: string; nama: string }> }) => entry.anggota));
    await prisma.kipappRawPayload.deleteMany({
      where: { scope: 'proyek', externalKey: 'proyek-sample' },
    });
    await prisma.kipappImportBatch.deleteMany({
      where: { source: 'test', scope: 'proyek', payloads: { none: {} } },
    });
  });

  afterAll(async () => {
    // Import membuat periode/tim/proyek/pegawai bernama data nyata (tanpa penanda
    // test) sehingga cleanupTestData tidak menyentuhnya; kosongkan agar tidak
    // bocor ke file test berikutnya dalam run yang sama.
    await deleteAllTestData(prisma);
    await prisma.$disconnect();
  });

  it('imports proyek sample and creates proyek + PIC without RKAnggota', async () => {
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    const proyekBefore = await prisma.proyek.findFirst({ where: { kipappProyekId: '398951', deletedAt: null } });
    const rkBefore = proyekBefore ? await prisma.rKAnggota.count({ where: { proyekId: proyekBefore.id } }) : 0;
    const result = await service.importPayload({
      scope: 'proyek',
      source: 'test',
      payload,
      externalKey: 'proyek-sample',
    });

    expect(result.status).toBe('OK');
    expect(result.counters.inserted + result.counters.updated + result.counters.skipped).toBeGreaterThan(0);

    const proyek = await prisma.proyek.findFirst({
      where: { kipappProyekId: '398951', deletedAt: null },
      include: { pics: true },
    });
    expect(proyek).toBeTruthy();
    expect(proyek!.pics.length).toBeGreaterThan(0);
    // Sumber tunggal RKAnggota adalah scope rk_proyek.
    expect(await prisma.rKAnggota.count({ where: { proyekId: proyek!.id } })).toBe(rkBefore);

    const tim = await prisma.tim.findFirst({ where: { kipappTimId: '61270', deletedAt: null } });
    expect(tim).toBeTruthy();
    const bound = await prisma.pegawai.findFirst({ where: { kipappPegawaiId: '78301' } });
    expect(bound).toMatchObject({ nip: '199703162019121001', menaraPegawaiId: 'test-menara-199703162019121001' });
    // Import penuh fixture memakan ~3,3–3,7 detik terisolasi dan mendekati 5 detik
    // dalam suite penuh di WSL; batas default 5000 ms membuatnya flaky.
  }, 15_000);

  it('reports a member absent from Menara with sync guidance without failing the project', async () => {
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    payload[0].anggota = [{ ...payload[0].anggota[0], pegawaiid: 'missing-menara-test', nipbaru: '198001012000011999' }];
    const result = await service.importPayload({ scope: 'proyek', source: 'test', payload, externalKey: 'missing-menara-test' });
    expect(result.status).toBe('PARTIAL');
    expect(result.errorDetails).toEqual([expect.objectContaining({ entryIndex: 0, code: 'PEGAWAI_UNRESOLVED' })]);
    expect(result.errorMessage).toMatch(/belum terdaftar di Kinara.*sync Menara/i);
  });
});
