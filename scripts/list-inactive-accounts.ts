/**
 * Perintah baca-saja: daftar akun nonaktif milik pegawai yang status kepegawaiannya
 * layak masuk dan tertaut Menara. `isActive` tidak membedakan "belum pernah
 * diaktifkan" dari "dimatikan admin", jadi operator meninjau lalu mengaktifkannya
 * di halaman Pegawai: `bun run accounts:inactive`.
 *
 * Impor sengaja relatif: image produksi tidak membawa `src/` maupun tsconfig.
 * Setiap berkas yang diimpor harus disalin di Dockerfile (dijaga test).
 */
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from '../src/core/policies/login-eligibility';
import { prisma } from '../src/infrastructure/database/prisma/client';

try {
  const daftar = await prisma.pegawai.findMany({
    where: {
      deletedAt: null,
      menaraPegawaiId: { not: null },
      status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] },
      user: { isActive: false, deletedAt: null },
    },
    select: { nip: true, namaLengkap: true, status: true, unitKerja: { select: { name: true } } },
    orderBy: { namaLengkap: 'asc' },
  });
  if (daftar.length === 0) {
    console.log('Tidak ada akun nonaktif yang perlu ditinjau.');
  } else {
    console.table(daftar.map(({ nip, namaLengkap, status, unitKerja }) => ({ nip, nama: namaLengkap, status, satker: unitKerja.name })));
    console.log(`${daftar.length} akun nonaktif. Tinjau, lalu aktifkan yang sesuai lewat halaman Pegawai.`);
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
