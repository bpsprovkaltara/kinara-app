import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { importKipappPayload } from '@/application/services/kipapp/kipapp-import-service';
import { seedJabatanKipapp } from '../../../prisma/seeds/jabatan-kipapp-mapping';
import { seedWilayahKaltara } from '../../../prisma/seeds/wilayah-kaltara';

const prisma = new PrismaClient();
const fixturePath = join(process.cwd(), 'tests/fixtures/kipapp/proyek-sample.json');

describe('KIPAPP import proyek', () => {
  beforeAll(async () => {
    await seedWilayahKaltara(prisma);
    await seedJabatanKipapp(prisma);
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
  });
});
