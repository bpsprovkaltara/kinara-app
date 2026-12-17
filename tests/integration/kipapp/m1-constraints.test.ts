import { afterAll, describe, expect, it } from 'bun:test';
import { Prisma, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const prefix = `${Date.now() % 10_000_000}`.padStart(7, '0') + `${Math.floor(Math.random() * 90) + 10}`;

/** Rantai minimal Periode→IKU→Tim→RKKetua→Proyek→2 RKAnggota untuk menguji constraint association. */
async function createRkChain() {
  const year = 3000 + Math.floor(Math.random() * 6000);
  const periode = await prisma.periodeKinerja.create({
    data: { name: `Uji ${prefix}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) },
  });
  const tim = await prisma.tim.create({ data: { name: `Tim ${prefix}` } });
  const iku = await prisma.iKU.create({ data: { periodeId: periode.id, code: `IKU-${prefix}`, name: 'IKU uji', target: 100 } });
  const rkKetua = await prisma.rKKetua.create({ data: { ikuId: iku.id, timId: tim.id, code: `RKK-${prefix}`, name: 'RK ketua uji' } });
  const proyek = await prisma.proyek.create({ data: { rkKetuaId: rkKetua.id, code: `PRY-${prefix}`, name: 'Proyek uji' } });
  const rkA = await prisma.rKAnggota.create({ data: { proyekId: proyek.id, code: `A-${prefix}`, name: 'RK A' } });
  const rkB = await prisma.rKAnggota.create({ data: { proyekId: proyek.id, code: `B-${prefix}`, name: 'RK B' } });
  const nip = `1990${prefix.padStart(10, '0')}0001`;
  await seedMenaraEmployees(prisma, [{ pegawaiid: `${prefix}1`, nipbaru: nip, nama: 'Pegawai constraint' }]);
  const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip } });
  return { rkA, rkB, pegawai };
}

describe('constraint M1 anggota_rk_anggota', () => {
  afterAll(async () => { await prisma.$disconnect(); });

  it('satu kipappAnggotaId boleh dipakai beberapa RK, kipappRkId tetap unik', async () => {
    const { rkA, rkB, pegawai } = await createRkChain();
    const anggotaid = `${prefix}77`;
    await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: rkA.id, pegawaiId: pegawai.id, kipappAnggotaId: anggotaid, kipappRkId: `${prefix}801` } });
    await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: rkB.id, pegawaiId: pegawai.id, kipappAnggotaId: anggotaid, kipappRkId: `${prefix}802` } });
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappAnggotaId: anggotaid } })).toBe(2);

    // PrismaPromise hanya thenable; rejects/resolves bun:test mensyaratkan Promise asli.
    await expect(
      Promise.resolve(prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: rkB.id, pegawaiId: pegawai.id, kipappRkId: `${prefix}801` } })),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });

  it('kipapp_raw_payload punya kolom lease', async () => {
    const columns = await prisma.$queryRaw<Array<{ column_name: string }>>`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'kipapp_raw_payload' AND column_name IN ('lease_token', 'lease_expires_at')`;
    expect(columns.map((c) => c.column_name).sort()).toEqual(['lease_expires_at', 'lease_token']);
  });
});
