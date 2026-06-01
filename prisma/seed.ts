/**
 * Database Seed Script
 *
 * Seeds the database with sample data for testing.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import bcrypt from "bcryptjs";
import { seedJabatanKipapp } from "./seeds/jabatan-kipapp-mapping";
import { seedKategoriPekerjaan } from "./seeds/kategori-pekerjaan";
import { seedWilayahKaltara } from "./seeds/wilayah-kaltara";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting database seed...");

  const ADMIN_EMAIL = "admin@kinara.dev";
  const KETUA_EMAIL = "ketua@kinara.dev";
  const ANGGOTA_EMAIL = "anggota@kinara.dev";
  const ADMIN_PASSWORD = "Admin123!";
  const KETUA_PASSWORD = "Ketua123!";
  const ANGGOTA_PASSWORD = "Anggota123!";

  // Keep seed idempotent when credential format changes.
  await prisma.user.updateMany({
    where: { email: "admin@example.com" },
    data: { email: ADMIN_EMAIL },
  });
  await prisma.user.updateMany({
    where: { email: "ketua@example.com" },
    data: { email: KETUA_EMAIL },
  });
  await prisma.user.updateMany({
    where: { email: "pegawai@example.com" },
    data: { email: ANGGOTA_EMAIL },
  });

  await prisma.pegawai.updateMany({
    where: { email: "admin@example.com" },
    data: { email: ADMIN_EMAIL },
  });
  await prisma.pegawai.updateMany({
    where: { email: "ketua@example.com" },
    data: { email: KETUA_EMAIL },
  });
  await prisma.pegawai.updateMany({
    where: { email: "pegawai@example.com" },
    data: { email: ANGGOTA_EMAIL },
  });

  // Create admin user
  const adminPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { password: adminPassword, isActive: true, deletedAt: null },
    create: {
      email: ADMIN_EMAIL,
      password: adminPassword,
      name: "Administrator",
      isActive: true,
      emailVerified: new Date(),
    },
  });

  console.log("✅ Admin user created:", admin.email);

  // Create unit kerja with contact fields (replaces Organization)
  const unitKerjaData = {
    name: "Bidang Kurikulum dan Pembelajaran",
    code: "BKP",
    slug: "dinas-pendidikan",
    address: "Jl. Gatot Subroto No. 123, Jakarta Selatan",
    phone: "021-12345678",
    email: "info@dinaspendidikan.go.id",
    timezone: "Asia/Jakarta",
    kepalaId: admin.id,
    createdById: admin.id,
  };

  let unitKerja = await prisma.unitKerja.findFirst({
    where: { slug: "dinas-pendidikan", deletedAt: null },
  });

  if (!unitKerja) {
    unitKerja = await prisma.unitKerja.create({ data: unitKerjaData });
  }

  console.log("✅ Unit Kerja created:", unitKerja.name);

  // Create pegawai profile for admin (with PPK role)
  const adminPegawai = await prisma.pegawai.upsert({
    where: { userId: admin.id },
    update: { role: "PPK" },
    create: {
      userId: admin.id,
      unitKerjaId: unitKerja.id,
      role: "PPK",
      nip: "199001012020121001",
      nipBps: "199001012",
      namaLengkap: "Dr. Ahmad Sudrajat, M.Pd",
      email: ADMIN_EMAIL,
      nomorHp: "081234567890",
      jabatan: "Kepala Dinas",
      jenisJabatan: "JPT",
      golongan: "IV/c",
      tanggalMasuk: new Date("2020-01-01"),
      status: "AKTIF",
    },
  });

  console.log("✅ Pegawai profile created for admin (PPK)");

  // Create sample test users
  const ketuaPassword = await bcrypt.hash(KETUA_PASSWORD, 10);
  const anggotaPassword = await bcrypt.hash(ANGGOTA_PASSWORD, 10);

  // Ketua Tim user
  const ketuaUser = await prisma.user.upsert({
    where: { email: KETUA_EMAIL },
    update: { password: ketuaPassword, isActive: true, deletedAt: null },
    create: {
      email: KETUA_EMAIL,
      password: ketuaPassword,
      name: "Siti Rahayu",
      isActive: true,
      emailVerified: new Date(),
    },
  });

  const ketuaPegawai = await prisma.pegawai.upsert({
    where: { userId: ketuaUser.id },
    update: {},
    create: {
      userId: ketuaUser.id,
      unitKerjaId: unitKerja.id,
      role: "PEGAWAI",
      nip: "199103202021032001",
      nipBps: "199103202",
      namaLengkap: "Siti Rahayu, S.T., M.T.",
      email: KETUA_EMAIL,
      nomorHp: "081234567891",
      jabatan: "Koordinator Statistik",
      jenisJabatan: "FUNGSIONAL",
      golongan: "III/c",
      atasanId: adminPegawai.id,
      tanggalMasuk: new Date("2021-03-01"),
      status: "AKTIF",
    },
  });

  console.log("✅ Ketua Tim user created:", ketuaUser.email);

  // Anggota Tim user
  const anggotaUser = await prisma.user.upsert({
    where: { email: ANGGOTA_EMAIL },
    update: { password: anggotaPassword, isActive: true, deletedAt: null },
    create: {
      email: ANGGOTA_EMAIL,
      password: anggotaPassword,
      name: "Budi Santoso",
      isActive: true,
      emailVerified: new Date(),
    },
  });

  const anggotaPegawai = await prisma.pegawai.upsert({
    where: { userId: anggotaUser.id },
    update: {},
    create: {
      userId: anggotaUser.id,
      unitKerjaId: unitKerja.id,
      role: "PEGAWAI",
      nip: "199205152022031002",
      nipBps: "199205152",
      namaLengkap: "Budi Santoso, S.Pd",
      email: ANGGOTA_EMAIL,
      nomorHp: "081234567892",
      jabatan: "Staf Kurikulum",
      jenisJabatan: "PELAKSANA",
      golongan: "III/a",
      atasanId: adminPegawai.id,
      tanggalMasuk: new Date("2022-03-15"),
      status: "AKTIF",
    },
  });

  console.log("✅ Anggota Tim user created:", anggotaUser.email);

  // Create periode kinerja
  let periode = await prisma.periodeKinerja.findFirst({
    where: { year: 2026, jenis: "TAHUNAN", deletedAt: null },
  });

  if (!periode) {
    periode = await prisma.periodeKinerja.create({
      data: {
        name: "Tahun 2026",
        year: 2026,
        jenis: "TAHUNAN",
        startDate: new Date("2026-01-01"),
        endDate: new Date("2026-12-31"),
        status: "AKTIF",
        isActive: true,
        createdById: admin.id,
      },
    });
  }

  console.log("✅ Periode Kinerja:", periode.name);

  // ============================================================================
  // HIERARCHY: IKU → RKKetua → Proyek → RKAnggota → TaskItem
  // ============================================================================

  // Create Tim
  let tim = await prisma.tim.findFirst({
    where: { name: "Tim Peningkatan Mutu Pendidikan", deletedAt: null },
  });

  if (!tim) {
    tim = await prisma.tim.create({
      data: {
        name: "Tim Peningkatan Mutu Pendidikan",
        description: "Tim yang bertanggung jawab meningkatkan mutu pendidikan",
        isActive: true,
      },
    });
  }

  console.log("✅ Tim:", tim.name);

  // Add Anggota Tim (Ketua + Anggota) - skip if already exists
  const existingAnggota = await prisma.anggotaTim.findFirst({
    where: { timId: tim.id, pegawaiId: ketuaPegawai.id },
  });

  if (!existingAnggota) {
    await prisma.anggotaTim.create({
      data: {
        timId: tim.id,
        pegawaiId: ketuaPegawai.id,
        isKetua: true,
      },
    });

    await prisma.anggotaTim.create({
      data: {
        timId: tim.id,
        pegawaiId: anggotaPegawai.id,
        isKetua: false,
      },
    });

    console.log("✅ Anggota Tim created (1 ketua, 1 anggota)");
  } else {
    console.log("✅ Anggota Tim already exists");
  }

  // Create IKU (Indikator Kinerja Utama)
  let iku = await prisma.iKU.findFirst({
    where: { code: "IKU-01", periodeId: periode.id, deletedAt: null },
  });
  if (!iku) {
    iku = await prisma.iKU.create({
      data: {
        timId: tim.id,
        periodeId: periode.id,
        code: "IKU-01",
        name: "Meningkatkan Kualitas Pembelajaran Nasional",
        description:
          "Indikator utama peningkatan kualitas pembelajaran di seluruh satuan pendidikan",
        target: 40,
        sortOrder: 1,
      },
    });
  }

  let iku2 = await prisma.iKU.findFirst({
    where: { code: "IKU-02", periodeId: periode.id, deletedAt: null },
  });
  if (!iku2) {
    iku2 = await prisma.iKU.create({
      data: {
        periodeId: periode.id,
        code: "IKU-02",
        name: "Meningkatkan Akses Pendidikan",
        description: "Indikator peningkatan akses dan pemerataan pendidikan",
        target: 30,
        sortOrder: 2,
      },
    });
  }

  console.log("✅ IKU:", iku.code, "&", iku2.code);

  await seedWilayahKaltara(prisma);
  console.log("✅ Wilayah Kaltara seeded");

  await seedJabatanKipapp(prisma);

  await seedKategoriPekerjaan(prisma);
  console.log("✅ Kategori pekerjaan BPS seeded (14)");
  console.log("✅ Jabatan KIPAPP mapping seeded");

  // Create RK Ketua
  let rkKetua = await prisma.rKKetua.findFirst({
    where: { code: "RKK-01", ikuId: iku.id, deletedAt: null },
  });
  if (!rkKetua) {
    rkKetua = await prisma.rKKetua.create({
      data: {
        ikuId: iku.id,
        timId: tim.id,
        code: "RKK-01",
        name: "Program Pelatihan Guru Inovatif",
        description: "Rencana kinerja ketua tim untuk program pelatihan guru",
        status: "DISETUJUI",
        sortOrder: 1,
      },
    });
  }

  console.log("✅ RK Ketua:", rkKetua.code);

  // Create Proyek
  let proyek = await prisma.proyek.findFirst({
    where: { code: "PRJ-01", rkKetuaId: rkKetua.id, deletedAt: null },
  });
  if (!proyek) {
    proyek = await prisma.proyek.create({
      data: {
        rkKetuaId: rkKetua.id,
        code: "PRJ-01",
        name: "Pelatihan Guru Batch 1",
        description: "Pelatihan batch pertama untuk 50 guru SD",
        status: "BERJALAN",
        startDate: new Date("2026-02-01"),
        endDate: new Date("2026-06-30"),
        sortOrder: 1,
        pics: {
          create: [{ pegawaiId: ketuaPegawai.id, isPrimary: true, peran: "Ketua Tim" }],
        },
      },
    });
  } else {
    await prisma.proyekPIC.upsert({
      where: {
        proyekId_pegawaiId: { proyekId: proyek.id, pegawaiId: ketuaPegawai.id },
      },
      update: { isPrimary: true },
      create: {
        proyekId: proyek.id,
        pegawaiId: ketuaPegawai.id,
        isPrimary: true,
        peran: "Ketua Tim",
      },
    });
  }

  console.log("✅ Proyek:", proyek.code);

  // Create RK Anggota (M2M anggota)
  let rkAnggota = await prisma.rKAnggota.findFirst({
    where: { code: "RK-A-01", proyekId: proyek.id, deletedAt: null },
  });
  if (!rkAnggota) {
    rkAnggota = await prisma.rKAnggota.create({
      data: {
        proyekId: proyek.id,
        code: "RK-A-01",
        name: "Penyusunan Modul Pelatihan",
        description: "Menyusun modul pelatihan metode pembelajaran inovatif",
        status: "DISETUJUI",
        sortOrder: 1,
        anggota: {
          create: [{ pegawaiId: anggotaPegawai.id }],
        },
      },
    });
  }

  console.log("✅ RK Anggota:", rkAnggota.code);

  // Create Kegiatan
  let kegiatan = await prisma.kegiatan.findFirst({
    where: { code: "KEG-01", proyekId: proyek.id, deletedAt: null },
  });
  if (!kegiatan) {
    kegiatan = await prisma.kegiatan.create({
      data: {
        proyekId: proyek.id,
        code: "KEG-01",
        name: "Penyusunan Modul Inti",
        description: "Kegiatan utama menyusun modul pelatihan",
        sortOrder: 1,
      },
    });
  }
  console.log("✅ Kegiatan:", kegiatan.code);

  // Create Aktivitas (dual-path: rkAnggotaId required, kegiatanId optional)
  const existingAktivitas = await prisma.aktivitas.findFirst({
    where: {
      code: "AKT-01",
      rkAnggotaId: rkAnggota.id,
      kegiatanId: kegiatan.id,
      deletedAt: null,
    },
  });
  if (!existingAktivitas) {
    await prisma.aktivitas.createMany({
      data: [
        {
          rkAnggotaId: rkAnggota.id,
          kegiatanId: kegiatan.id,
          code: "AKT-01",
          name: "Draft Modul Matematika",
          description: "Membuat draft modul pelatihan matematika inovatif",
          status: "DONE",
          startDate: new Date("2026-02-01"),
          dueDate: new Date("2026-03-15"),
          completedAt: new Date("2026-03-10"),
          sortOrder: 1,
        },
        {
          rkAnggotaId: rkAnggota.id,
          kegiatanId: kegiatan.id,
          code: "AKT-02",
          name: "Draft Modul Bahasa Indonesia",
          description: "Membuat draft modul pelatihan bahasa Indonesia inovatif",
          status: "IN_PROGRESS",
          startDate: new Date("2026-03-01"),
          dueDate: new Date("2026-04-15"),
          sortOrder: 2,
        },
        {
          rkAnggotaId: rkAnggota.id,
          kegiatanId: kegiatan.id,
          code: "AKT-03",
          name: "Draft Modul IPA",
          description: "Membuat draft modul pelatihan IPA inovatif",
          status: "TODO",
          startDate: new Date("2026-04-01"),
          dueDate: new Date("2026-05-15"),
          sortOrder: 3,
        },
      ],
    });
    console.log("✅ Aktivitas created (3)");
  } else {
    console.log("✅ Aktivitas already exist");
  }

  console.log("\n✨ Database seeding completed successfully!");
  console.log("\n📝 Sample Login Credentials:");
  console.log(`   Admin (PPK): ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log(`   Ketua Tim: ${KETUA_EMAIL} / ${KETUA_PASSWORD}`);
  console.log(`   Anggota Tim: ${ANGGOTA_EMAIL} / ${ANGGOTA_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error("❌ Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
