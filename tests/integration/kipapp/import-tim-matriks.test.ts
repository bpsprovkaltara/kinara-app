import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { importKipappPayload } from '@/application/services/kipapp/kipapp-import-service';
import { seedJabatanKipapp } from '../../../prisma/seeds/jabatan-kipapp-mapping';
import { seedWilayahKaltara } from '../../../prisma/seeds/wilayah-kaltara';

const prisma = new PrismaClient();
const fixturePath = join(process.cwd(), 'tests/fixtures/kipapp/contoh_tim2.json');

describe('KIPAPP import tim_matriks', () => {
  beforeAll(async () => {
    await seedWilayahKaltara(prisma);
    await seedJabatanKipapp(prisma);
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

  it('imports contoh_tim2.json and creates tim + pegawai + rk ketua', async () => {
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
      where: { kipappTimId: '61088', deletedAt: null },
      include: { anggota: { where: { deletedAt: null } } },
    });
    expect(tim).toBeTruthy();
    expect(tim!.anggota.length).toBeGreaterThanOrEqual(1);

    const rkCount = await prisma.rKKetua.count({
      where: { deletedAt: null, kipappRkKetuaId: { not: null } },
    });
    expect(rkCount).toBeGreaterThan(0);

    const duplicate = await importKipappPayload(prisma, {
      scope: 'tim_matriks',
      source: 'test',
      payload,
      externalKey: 'contoh_tim2',
    });
    expect(duplicate.counters.skipped).toBeGreaterThanOrEqual(1);
  });
});
