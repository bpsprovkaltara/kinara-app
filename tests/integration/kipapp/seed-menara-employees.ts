import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';

const passwordHasher = new BunPasswordHasher();

type KipappEmployee = { pegawaiid: string; nipbaru?: string; nama: string };

/** Menyiapkan profil source-linked; importer KIPAPP hanya boleh menambah binding lokal. */
export async function seedMenaraEmployees(prisma: PrismaClient, employees: KipappEmployee[]) {
  const unit = await prisma.unitKerja.upsert({
    where: { slug: 'kipapp-menara-test' },
    create: { name: 'Unit Menara Test', code: 'MENARA-TEST', slug: 'kipapp-menara-test' },
    update: {},
  });
  const password = await passwordHasher.hash('MenaraTest123!');
  for (const employee of [...new Map(employees.filter((item) => /^\d{18}$/.test(item.nipbaru ?? '')).map((item) => [item.nipbaru!, item])).values()]) {
    const existing = await prisma.pegawai.findUnique({ where: { nip: employee.nipbaru! } });
    if (existing) {
      await prisma.pegawai.update({ where: { id: existing.id }, data: { kipappPegawaiId: null, menaraPegawaiId: existing.menaraPegawaiId ?? `test-menara-${employee.nipbaru}` } });
      continue;
    }
    const user = await prisma.user.create({ data: { email: `menara-${employee.nipbaru}@test.invalid`, password, name: employee.nama, isActive: false } });
    await prisma.pegawai.create({ data: {
      userId: user.id, unitKerjaId: unit.id, nip: employee.nipbaru!, namaLengkap: employee.nama,
      email: `pegawai-${employee.nipbaru}@test.invalid`, jabatan: 'Pegawai Menara', jenisJabatan: 'PELAKSANA',
      golongan: 'III/a', tanggalMasuk: new Date('2020-01-01'), status: 'AKTIF', menaraPegawaiId: `test-menara-${employee.nipbaru}`,
    } });
  }
}
