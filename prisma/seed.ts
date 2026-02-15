/**
 * Database Seed Script
 *
 * Seeds the database with sample data for testing.
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting database seed...");

  // Create admin user
  const adminPassword = await bcrypt.hash("Admin123!", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      email: "admin@example.com",
      password: adminPassword,
      name: "Administrator",
      isActive: true,
      emailVerified: new Date(),
    },
  });

  console.log("✅ Admin user created:", admin.email);

  // Create sample organization
  const organization = await prisma.organization.upsert({
    where: { slug: "dinas-pendidikan" },
    update: {},
    create: {
      name: "Dinas Pendidikan Kota Jakarta",
      slug: "dinas-pendidikan",
      address: "Jl. Gatot Subroto No. 123, Jakarta Selatan",
      phone: "021-12345678",
      email: "info@dinaspendidikan.go.id",
      timezone: "Asia/Jakarta",
      createdById: admin.id,
    },
  });

  console.log("✅ Organization created:", organization.name);

  // Add admin to organization as PPK
  const existingAdminMember = await prisma.organizationMember.findFirst({
    where: {
      organizationId: organization.id,
      userId: admin.id,
      deletedAt: null,
    },
  });
  if (!existingAdminMember) {
    await prisma.organizationMember.create({
      data: {
        organizationId: organization.id,
        userId: admin.id,
        role: "PPK",
        isActive: true,
      },
    });
  }

  console.log("✅ Admin added to organization as PPK");

  // Create unit kerja
  const unitKerja = await prisma.unitKerja.create({
    data: {
      organizationId: organization.id,
      name: "Bidang Kurikulum dan Pembelajaran",
      code: "BKP",
      level: 1,
      kepalaId: admin.id,
      createdById: admin.id,
    },
  });

  console.log("✅ Unit Kerja created:", unitKerja.name);

  // Create pegawai profile for admin
  const adminPegawai = await prisma.pegawai.upsert({
    where: { userId: admin.id },
    update: {},
    create: {
      userId: admin.id,
      organizationId: organization.id,
      unitKerjaId: unitKerja.id,
      nip: "199001012020121001",
      nipBps: "199001012",
      namaLengkap: "Dr. Ahmad Sudrajat, M.Pd",
      email: "admin@example.com",
      nomorHp: "081234567890",
      jabatan: "Kepala Dinas",
      jenisJabatan: "JPT",
      golongan: "IV/c",
      tanggalMasuk: new Date("2020-01-01"),
      status: "AKTIF",
    },
  });

  console.log("✅ Pegawai profile created for admin");

  // Create sample test users
  const testPassword = await bcrypt.hash("Test123!", 10);

  // Ketua Tim user
  const ketuaUser = await prisma.user.upsert({
    where: { email: "ketua@example.com" },
    update: {},
    create: {
      email: "ketua@example.com",
      password: testPassword,
      name: "Siti Rahayu",
      isActive: true,
      emailVerified: new Date(),
    },
  });

  const existingKetuaMember = await prisma.organizationMember.findFirst({
    where: {
      organizationId: organization.id,
      userId: ketuaUser.id,
      deletedAt: null,
    },
  });
  if (!existingKetuaMember) {
    await prisma.organizationMember.create({
      data: {
        organizationId: organization.id,
        userId: ketuaUser.id,
        role: "PEGAWAI",
        isActive: true,
      },
    });
  }

  const ketuaPegawai = await prisma.pegawai.upsert({
    where: { userId: ketuaUser.id },
    update: {},
    create: {
      userId: ketuaUser.id,
      organizationId: organization.id,
      unitKerjaId: unitKerja.id,
      nip: "199103202021032001",
      nipBps: "199103202",
      namaLengkap: "Siti Rahayu, S.T., M.T.",
      email: "ketua@example.com",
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
    where: { email: "pegawai@example.com" },
    update: {},
    create: {
      email: "pegawai@example.com",
      password: testPassword,
      name: "Budi Santoso",
      isActive: true,
      emailVerified: new Date(),
    },
  });

  const existingAnggotaMember = await prisma.organizationMember.findFirst({
    where: {
      organizationId: organization.id,
      userId: anggotaUser.id,
      deletedAt: null,
    },
  });
  if (!existingAnggotaMember) {
    await prisma.organizationMember.create({
      data: {
        organizationId: organization.id,
        userId: anggotaUser.id,
        role: "PEGAWAI",
        isActive: true,
      },
    });
  }

  const anggotaPegawai = await prisma.pegawai.upsert({
    where: { userId: anggotaUser.id },
    update: {},
    create: {
      userId: anggotaUser.id,
      organizationId: organization.id,
      unitKerjaId: unitKerja.id,
      nip: "199205152022031002",
      nipBps: "199205152",
      namaLengkap: "Budi Santoso, S.Pd",
      email: "pegawai@example.com",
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
  const periode = await prisma.periodeKinerja.create({
    data: {
      organizationId: organization.id,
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

  console.log("✅ Periode Kinerja created:", periode.name);

  // ============================================================================
  // NEW HIERARCHY: RKJPT → IKIJPT → Tim → RKKetua → Proyek → RKAnggota → IKIAnggota → TaskItem
  // ============================================================================

  // Create Tim
  const tim = await prisma.tim.create({
    data: {
      organizationId: organization.id,
      name: "Tim Peningkatan Mutu Pendidikan",
      description: "Tim yang bertanggung jawab meningkatkan mutu pendidikan",
      isActive: true,
    },
  });

  console.log("✅ Tim created:", tim.name);

  // Add Anggota Tim (Ketua + Anggota)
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

  // Create RK JPT (for JPT official - admin is JPT)
  const rkJpt = await prisma.rKJPT.create({
    data: {
      pegawaiId: adminPegawai.id,
      organizationId: organization.id,
      periodeId: periode.id,
      unitKerjaId: unitKerja.id,
      code: "RKJPT-01",
      name: "Rencana Kinerja Kepala Dinas 2026",
      description: "Rencana kinerja tahunan Kepala Dinas Pendidikan",
      sortOrder: 1,
    },
  });

  console.log("✅ RK JPT created:", rkJpt.code);

  // Create IKI JPT (formerly IKU)
  const ikiJpt = await prisma.iKIJPT.create({
    data: {
      rkJptId: rkJpt.id,
      timId: tim.id,
      organizationId: organization.id,
      periodeId: periode.id,
      code: "IKIJPT-01",
      name: "Meningkatkan Kualitas Pembelajaran Nasional",
      description:
        "Indikator utama peningkatan kualitas pembelajaran di seluruh satuan pendidikan",
      target: 40,
      sortOrder: 1,
    },
  });

  const ikiJpt2 = await prisma.iKIJPT.create({
    data: {
      rkJptId: rkJpt.id,
      organizationId: organization.id,
      periodeId: periode.id,
      code: "IKIJPT-02",
      name: "Meningkatkan Akses Pendidikan",
      description: "Indikator peningkatan akses dan pemerataan pendidikan",
      target: 30,
      sortOrder: 2,
    },
  });

  console.log("✅ IKI JPT created:", ikiJpt.code, "&", ikiJpt2.code);

  // Create RK Ketua (now under IKI JPT, not IKU)
  const rkKetua = await prisma.rKKetua.create({
    data: {
      ikiJptId: ikiJpt.id,
      timId: tim.id,
      code: "RK-K-01",
      name: "Program Pelatihan Guru Inovatif",
      description: "Rencana kinerja ketua tim untuk program pelatihan guru",
      status: "DISETUJUI",
      sortOrder: 1,
    },
  });

  console.log("✅ RK Ketua created:", rkKetua.code);

  // Create Proyek (now directly under RK Ketua, not via IKI Ketua)
  const proyek = await prisma.proyek.create({
    data: {
      rkKetuaId: rkKetua.id,
      picId: ketuaPegawai.id,
      code: "PRJ-01",
      name: "Pelatihan Guru Batch 1",
      description: "Pelatihan batch pertama untuk 50 guru SD",
      status: "BERJALAN",
      startDate: new Date("2026-02-01"),
      endDate: new Date("2026-06-30"),
      sortOrder: 1,
    },
  });

  console.log("✅ Proyek created:", proyek.code);

  // Create RK Anggota
  const rkAnggota = await prisma.rKAnggota.create({
    data: {
      proyekId: proyek.id,
      pegawaiId: anggotaPegawai.id,
      code: "RK-A-01",
      name: "Penyusunan Modul Pelatihan",
      description: "Menyusun modul pelatihan metode pembelajaran inovatif",
      status: "DISETUJUI",
      sortOrder: 1,
    },
  });

  console.log("✅ RK Anggota created:", rkAnggota.code);

  // Create IKI Anggota
  const ikiAnggota = await prisma.iKIAnggota.create({
    data: {
      rkAnggotaId: rkAnggota.id,
      code: "IKI-A-01",
      name: "Jumlah Modul Diselesaikan",
      description: "Target jumlah modul pelatihan yang diselesaikan",
      bobot: 70,
      sortOrder: 1,
    },
  });

  const ikiAnggota2 = await prisma.iKIAnggota.create({
    data: {
      rkAnggotaId: rkAnggota.id,
      code: "IKI-A-02",
      name: "Review Kualitas Modul",
      description: "Skor review kualitas modul oleh tim",
      bobot: 30,
      sortOrder: 2,
    },
  });

  console.log(
    "✅ IKI Anggota created:",
    ikiAnggota.code,
    "&",
    ikiAnggota2.code,
  );

  // Create Task Items
  await prisma.taskItem.createMany({
    data: [
      {
        ikiAnggotaId: ikiAnggota.id,
        code: "TASK-01",
        name: "Draft Modul Matematika",
        description: "Membuat draft modul pelatihan matematika inovatif",
        status: "DONE",
        startDate: new Date("2026-02-01"),
        dueDate: new Date("2026-03-15"),
        completedAt: new Date("2026-03-10"),
        sortOrder: 1,
      },
      {
        ikiAnggotaId: ikiAnggota.id,
        code: "TASK-02",
        name: "Draft Modul Bahasa Indonesia",
        description: "Membuat draft modul pelatihan bahasa Indonesia inovatif",
        status: "IN_PROGRESS",
        startDate: new Date("2026-03-01"),
        dueDate: new Date("2026-04-15"),
        sortOrder: 2,
      },
      {
        ikiAnggotaId: ikiAnggota.id,
        code: "TASK-03",
        name: "Draft Modul IPA",
        description: "Membuat draft modul pelatihan IPA inovatif",
        status: "TODO",
        startDate: new Date("2026-04-01"),
        dueDate: new Date("2026-05-15"),
        sortOrder: 3,
      },
    ],
  });

  console.log("✅ Task Items created (3 tasks)");

  console.log("\n✨ Database seeding completed successfully!");
  console.log("\n📝 Sample Login Credentials:");
  console.log("   Admin (PPK): admin@example.com / Admin123!");
  console.log("   Ketua Tim: ketua@example.com / Test123!");
  console.log("   Anggota Tim: pegawai@example.com / Test123!");
}

main()
  .catch((e) => {
    console.error("❌ Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
