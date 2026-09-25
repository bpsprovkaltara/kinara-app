import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { createPrismaClient } from '@/infrastructure/database/prisma/client';
import { importKipappPayload } from '@/application/services/kipapp/kipapp-import-service';
import { seedJabatanKipapp } from '../../../prisma/seeds/jabatan-kipapp-mapping';
import { seedWilayahKaltara } from '../../../prisma/seeds/wilayah-kaltara';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = createPrismaClient();
const fixturePath = join(process.cwd(), 'tests/fixtures/kipapp/anonymous/contoh_tim2.json');

// Fixture sintetis wajib tersedia agar kontrak importer selalu diuji di CI.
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
    await prisma.$disconnect();
  });

  it('imports contoh_tim2.json and binds existing Menara pegawai into tim + rk ketua', async () => {
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    const result = await importKipappPayload(prisma, {
      scope: 'tim_matriks',
      source: 'test',
      payload,
      externalKey: 'contoh_tim2',
    });

    expect(result.status).not.toBe('ERROR');
    expect(result.status).toBe('OK');
    expect(result.counters.inserted + result.counters.updated + result.counters.skipped).toBeGreaterThan(0);

    const tim = await prisma.tim.findFirst({
      where: { kipappTimId: '990202', deletedAt: null },
      include: { anggota: { where: { deletedAt: null } } },
    });
    expect(tim).toBeTruthy();
    expect(tim!.anggota.length).toBeGreaterThanOrEqual(1);

    const expectedRkKetuaId = payload
      .flatMap((entry: { anggota: Array<{ rencanakinerja?: Array<{ rkketuaid: string }> }> }) => entry.anggota)
      .flatMap((anggota: { rencanakinerja?: Array<{ rkketuaid: string }> }) => anggota.rencanakinerja ?? [])[0]?.rkketuaid;
    expect(expectedRkKetuaId).toBeTruthy();
    const rkCount = await prisma.rKKetua.count({
      where: { deletedAt: null, kipappRkKetuaId: expectedRkKetuaId },
    });
    expect(rkCount).toBe(1);
    const expectedNip = payload
      .flatMap((entry: { anggota: Array<{ pegawaiid: string; nipbaru?: string }> }) => entry.anggota)
      .find((a: { pegawaiid: string }) => String(a.pegawaiid) === '990002')?.nipbaru;
    const bound = await prisma.pegawai.findFirst({ where: { kipappPegawaiId: '990002' } });
    expect(bound).toMatchObject({ nip: expectedNip, menaraPegawaiId: `test-menara-${expectedNip}` });

    const duplicate = await importKipappPayload(prisma, {
      scope: 'tim_matriks',
      source: 'test',
      payload,
      externalKey: 'contoh_tim2',
    });
    expect(duplicate.counters.skipped).toBeGreaterThanOrEqual(1);
  });
});
