/**
 * Perintah: buat akun Super Admin pertama (ADR 0013), dijalankan operator di
 * terminal container produksi: `bun run super-admin:create`.
 *
 * Menolak bila masih ada Super Admin aktif, jadi perintah yang sama juga jalan
 * pemulihan saat semua Super Admin terkunci. NIP yang sudah terdaftar (misalnya
 * hasil sinkronisasi Menara) dijadikan Super Admin, bukan dibuat dobel.
 *
 * Impor sengaja relatif dan sedikit: image produksi tidak membawa `src/` maupun
 * tsconfig. Setiap berkas yang diimpor harus disalin di Dockerfile (dijaga test).
 */
import { createInterface } from 'node:readline';
import type { PrismaClient } from '../src/infrastructure/database/prisma/generated-client';
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from '../src/core/policies/login-eligibility';
import { prisma } from '../src/infrastructure/database/prisma/client';
import { BunPasswordHasher } from '../src/infrastructure/auth/BunPasswordHasher';
import { validatePasswordStrength } from '../src/shared/utils/password';

const PASSWORD_RULE = 'Password minimal 8 karakter, berisi huruf besar, huruf kecil, angka, dan karakter spesial.';

/** Kesalahan yang pesannya aman dan cukup untuk operator. */
export class SetupError extends Error {}

export interface SatkerBaru { nama: string; kodeBps: string }

export type SuperAdminInput =
  | { nip: string; password: string; pegawaiId: string }
  | { nip: string; password: string; nama: string; email: string; satker: { id: string } | SatkerBaru };

/** Digit 9-14 NIP adalah tahun dan bulan mulai kerja; bulan PPPK bukan 01-12, jadi jatuh ke Januari. */
export function tanggalMasukDariNip(nip: string): Date {
  const tahun = Number(nip.slice(8, 12));
  const bulan = Number(nip.slice(12, 14));
  const tahunIni = new Date().getUTCFullYear();
  if (tahun < 1960 || tahun > tahunIni) return new Date(Date.UTC(tahunIni, 0, 1));
  return new Date(Date.UTC(tahun, bulan >= 1 && bulan <= 12 ? bulan - 1 : 0, 1));
}

/** Gagal bila masih ada Super Admin yang bisa login. */
export async function assertNoActiveSuperAdmin(db: Pick<PrismaClient, 'pegawai'>): Promise<void> {
  const ada = await db.pegawai.count({
    where: { role: 'SUPER_ADMIN', status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] }, deletedAt: null, user: { isActive: true, deletedAt: null } },
  });
  if (ada > 0) {
    throw new SetupError('Sudah ada Super Admin aktif. Tambahkan Super Admin lain lewat menu Pegawai di Kinara.');
  }
}

/** Membuat atau menunjuk Super Admin dalam satu transaksi; mengembalikan email login. */
export async function createSuperAdmin(db: PrismaClient, input: SuperAdminInput): Promise<string> {
  if (!/^\d{18}$/.test(input.nip)) throw new SetupError('NIP harus 18 digit angka.');
  if (!validatePasswordStrength(input.password).isValid) throw new SetupError(PASSWORD_RULE);
  const password = await new BunPasswordHasher().hash(input.password);

  return db.$transaction(async (tx) => {
    // Kunci yang sama dengan PrismaPegawaiRepository: dua perintah bersamaan tidak membuat dua akun.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(91013)`;
    await assertNoActiveSuperAdmin(tx);

    if ('pegawaiId' in input) {
      const pegawai = await tx.pegawai.update({
        where: { id: input.pegawaiId, nip: input.nip },
        data: { role: 'SUPER_ADMIN', status: 'AKTIF', deletedAt: null },
      });
      const user = await tx.user.update({
        where: { id: pegawai.userId },
        data: { password, isActive: true, deletedAt: null },
      });
      return user.email;
    }

    const email = input.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new SetupError('Format email tidak valid.');
    if (!input.nama.trim()) throw new SetupError('Nama wajib diisi.');
    if (await tx.user.count({ where: { email: { equals: email, mode: 'insensitive' } } })) {
      throw new SetupError('Email sudah dipakai akun lain.');
    }

    let unitKerjaId: string;
    if ('id' in input.satker) {
      unitKerjaId = input.satker.id;
    } else {
      const { nama, kodeBps } = input.satker;
      if (!nama.trim() || !/^\d{4}$/.test(kodeBps)) {
        throw new SetupError('Nama satker wajib diisi dan kode BPS harus 4 digit.');
      }
      const satker = await tx.unitKerja.create({
        // Kode wilayah BPS berakhiran 00 berarti provinsi, misalnya 6500.
        data: { name: nama.trim(), code: kodeBps, kodeBps, jenisSatker: kodeBps.endsWith('00') ? 'PROVINSI' : 'KABKOTA' },
      });
      unitKerjaId = satker.id;
    }

    await tx.user.create({
      data: {
        email,
        password,
        name: input.nama.trim(),
        pegawai: {
          create: {
            unitKerjaId,
            nip: input.nip,
            namaLengkap: input.nama.trim(),
            email,
            role: 'SUPER_ADMIN',
            // Jabatan sementara: diganti sinkronisasi Menara atau lewat menu Pegawai.
            jabatan: 'Staf',
            jenisJabatan: 'PELAKSANA',
            golongan: 'III/a',
            tanggalMasuk: tanggalMasukDariNip(input.nip),
          },
        },
      },
    });
    return email;
  });
}

/** Tanya jawab lewat terminal; password tidak ditampilkan. */
async function main() {
  await assertNoActiveSuperAdmin(prisma);

  const rl = createInterface({ input: process.stdin, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const tanya = async (label: string): Promise<string> => {
    process.stdout.write(`${label}: `);
    const { value, done } = await lines.next();
    if (done) throw new SetupError('Dibatalkan.');
    return value.trim();
  };
  const echo = (on: boolean) => {
    if (process.stdin.isTTY) Bun.spawnSync(['stty', on ? 'echo' : '-echo'], { stdin: 'inherit' });
  };
  const tanyaPassword = async (label: string): Promise<string> => {
    echo(false);
    try {
      process.stdout.write(`${label}: `);
      const { value, done } = await lines.next();
      if (done) throw new SetupError('Dibatalkan.');
      return value;
    } finally {
      echo(true);
      process.stdout.write('\n');
    }
  };
  process.on('SIGINT', () => {
    echo(true);
    process.exit(130);
  });

  try {
    console.log('Membuat Super Admin Kinara. Tekan Ctrl+C untuk batal.\n');
    const nip = await tanya('NIP (18 digit, harus sama dengan di Menara)');
    if (!/^\d{18}$/.test(nip)) throw new SetupError('NIP harus 18 digit angka.');

    const terdaftar = await prisma.pegawai.findUnique({ where: { nip }, include: { user: true, unitKerja: true } });
    let identitas: { pegawaiId: string } | { nama: string; email: string; satker: { id: string } | SatkerBaru };
    if (terdaftar) {
      console.log(`\nNIP sudah terdaftar: ${terdaftar.namaLengkap}, ${terdaftar.unitKerja.name}, login ${terdaftar.user.email}`);
      const setuju = await tanya('Jadikan Super Admin dan ganti password-nya? (ya/tidak)');
      if (setuju.toLowerCase() !== 'ya') throw new SetupError('Dibatalkan.');
      identitas = { pegawaiId: terdaftar.id };
    } else {
      const nama = await tanya('Nama lengkap');
      const email = await tanya('Email (untuk login)');
      const satkerList = await prisma.unitKerja.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } });
      let nomor = 0;
      if (satkerList.length > 0) {
        console.log('\nSatker:');
        satkerList.forEach((satker, index) => console.log(`  ${index + 1}. ${satker.name}`));
        console.log('  0. Buat satker baru');
        nomor = Number((await tanya('Pilih nomor satker')) || NaN);
        if (!Number.isInteger(nomor) || nomor < 0 || nomor > satkerList.length) throw new SetupError('Nomor satker tidak valid.');
      }
      const satker = nomor > 0
        ? { id: satkerList[nomor - 1].id }
        : { nama: await tanya('Nama satker (misalnya BPS Provinsi Kalimantan Utara)'), kodeBps: await tanya('Kode BPS satker (4 digit, misalnya 6500)') };
      identitas = { nama, email, satker };
    }

    console.log(`\n${PASSWORD_RULE}`);
    const password = await tanyaPassword('Password');
    if (password !== await tanyaPassword('Ulangi password')) throw new SetupError('Kedua password tidak sama.');

    const loginEmail = await createSuperAdmin(prisma, { nip, password, ...identitas });
    console.log(`\nSelesai. Masuk ke Kinara dengan email ${loginEmail}.`);
  } finally {
    rl.close();
  }
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    // Kesalahan tak terduga (koneksi, constraint) tetap tampil utuh agar bisa ditelusuri.
    console.error(error instanceof SetupError ? `\nGagal: ${error.message}` : error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
