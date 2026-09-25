import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { createPrismaClient } from '@/infrastructure/database/prisma/client';
import { importKipappPayload } from '@/application/services/kipapp/kipapp-import-service';
import { seedJabatanKipapp } from '../../../prisma/seeds/jabatan-kipapp-mapping';
import { seedWilayahKaltara } from '../../../prisma/seeds/wilayah-kaltara';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = createPrismaClient();
const fixturePath = join(process.cwd(), 'tests/fixtures/kipapp/private/proyek-sample.json');

// Fixture = ekspor KipApp asli (PII), gitignored; test di-skip bila file tidak ada.
describe.skipIf(!existsSync(fixturePath))('KIPAPP import proyek', () => {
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
    await prisma.$disconnect();
  });

  it('imports proyek sample and creates proyek + PIC + RKAnggota', async () => {
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    const result = await importKipappPayload(prisma, {
      scope: 'proyek',
      source: 'test',
      payload,
      externalKey: 'proyek-sample',
    });

    expect(result.status).toBe('OK');
    expect(result.counters.inserted + result.counters.updated).toBeGreaterThan(0);

    const proyek = await prisma.proyek.findFirst({
      where: { kipappProyekId: '398951', deletedAt: null },
      include: { pics: true, rkAnggota: { where: { deletedAt: null } } },
    });
    expect(proyek).toBeTruthy();
    expect(proyek!.pics.length).toBeGreaterThan(0);
    expect(proyek!.rkAnggota.length).toBeGreaterThan(0);

    const tim = await prisma.tim.findFirst({ where: { kipappTimId: '61270', deletedAt: null } });
    expect(tim).toBeTruthy();
    const expectedNip = payload
      .flatMap((entry: { anggota: Array<{ pegawaiid: string; nipbaru?: string }> }) => entry.anggota)
      .find((a: { pegawaiid: string }) => String(a.pegawaiid) === '78301')?.nipbaru;
    const bound = await prisma.pegawai.findFirst({ where: { kipappPegawaiId: '78301' } });
    expect(bound).toMatchObject({ nip: expectedNip, menaraPegawaiId: `test-menara-${expectedNip}` });
  });

  it('fails with sync guidance when NIP is absent from Menara', async () => {
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    payload[0].anggota = [{ ...payload[0].anggota[0], pegawaiid: 'missing-menara-test', nipbaru: '198001012000011999' }];
    const result = await importKipappPayload(prisma, { scope: 'proyek', source: 'test', payload, externalKey: 'missing-menara-test' });
    expect(result.status).toBe('ERROR');
    expect(result.errorMessage).toMatch(/belum tersedia dari Menara.*sync Menara/i);
  });
});
