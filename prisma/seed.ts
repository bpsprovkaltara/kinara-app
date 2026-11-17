/**
 * Database Seed Script
 *
 * Mengisi database development dengan dataset demo end-to-end yang idempoten.
 */

import { PrismaClient } from "@/infrastructure/database/prisma/generated-client";
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import {
  DEMO_ACCOUNTS,
  DEMO_TEAMS,
  DemoProjectFixture,
  getDemoSeedSummary,
  validateDemoSeedFixture,
} from "./seeds/demo-fixtures";
import { seedJabatanKipapp } from "./seeds/jabatan-kipapp-mapping";
import { seedKategoriPekerjaan } from "./seeds/kategori-pekerjaan";
import { seedWilayahKaltara } from "./seeds/wilayah-kaltara";
import { seedUnitKerjaHierarchy } from "./seeds/unit-kerja-hierarchy";
import { assertSeedTarget } from "./seeds/seed-guard";
import { seedTestAccounts, TEST_ACCOUNTS, TEST_PASSWORD } from "./seeds/test-accounts";
import { addTeamMembership } from "@/application/services/team-membership-writer";

const passwordHasher = new BunPasswordHasher();

const prisma = new PrismaClient();

type UserRow = Awaited<ReturnType<typeof prisma.user.upsert>>;
type PegawaiRow = Awaited<ReturnType<typeof prisma.pegawai.upsert>>;
type TimRow = Awaited<ReturnType<typeof prisma.tim.create>>;
type IkuRow = Awaited<ReturnType<typeof prisma.iKU.create>>;
type RkKetuaRow = Awaited<ReturnType<typeof prisma.rKKetua.create>>;
type ProyekRow = Awaited<ReturnType<typeof prisma.proyek.create>>;
type RkAnggotaRow = Awaited<ReturnType<typeof prisma.rKAnggota.create>>;
type KegiatanRow = Awaited<ReturnType<typeof prisma.kegiatan.create>>;
type BahanRow = Awaited<ReturnType<typeof prisma.bahan.create>>;
type SiklusRow = Awaited<ReturnType<typeof prisma.siklusPenugasan.create>>;

const DEMO_UNIT_KERJA = {
  name: "BPS Provinsi Kalimantan Utara",
  code: "BPS-KALTARA",
  slug: "bps-kaltara-demo",
  address: "Jl. H. Masykur No. 12, Tanjung Selor",
  phone: "0552-20226",
  email: "kaltara@bps.go.id",
  timezone: "Asia/Makassar",
} as const;

const DEMO_BAHAN = [
  {
    judul: "Template Rencana Kegiatan Mingguan",
    deskripsi: "Format ringkas untuk memecah proyek menjadi kegiatan dan aktivitas mingguan.",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    tags: ["template", "rencana", "mingguan"],
  },
  {
    judul: "Panduan Quality Control Data",
    deskripsi: "Checklist validasi, rekonsiliasi, dan pemeriksaan anomali data.",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    tags: ["qc", "validasi", "data"],
  },
  {
    judul: "Standar Metadata Kegiatan Statistik",
    deskripsi: "Rujukan metadata kegiatan statistik sektoral dan internal.",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    tags: ["metadata", "standar", "statistik"],
  },
  {
    judul: "Template Laporan Akhir Proyek",
    deskripsi: "Struktur laporan akhir proyek kinerja tim.",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    tags: ["laporan", "proyek", "template"],
  },
  {
    judul: "Contoh Bahan Diseminasi",
    deskripsi: "Contoh slide dan infografis untuk publikasi indikator.",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    tags: ["diseminasi", "slide", "infografis"],
  },
  {
    judul: "Panduan Integrasi KIPAPP",
    deskripsi: "Catatan teknis mapping struktur tim, proyek, dan rencana kinerja.",
    url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    tags: ["kipapp", "integrasi", "mapping"],
  },
] as const;

const RK_ANGGOTA_TEMPLATES = [
  {
    codeSuffix: "01",
    name: "Koordinasi, Persiapan, dan Pengumpulan Data",
    description: "Mengelola persiapan teknis, koordinasi responden, dan pelaksanaan lapangan.",
  },
  {
    codeSuffix: "02",
    name: "Pengolahan, Analisis, dan Diseminasi",
    description: "Mengelola validasi, analisis, penyusunan output, dan publikasi hasil.",
  },
] as const;

const KEGIATAN_TEMPLATES = [
  {
    code: "KEG-01",
    name: "Persiapan dan Koordinasi",
    metode: "Rapat koordinasi",
    output: "Notulen, jadwal kerja, dan daftar kebutuhan",
  },
  {
    code: "KEG-02",
    name: "Pelaksanaan dan Quality Control",
    metode: "Kunjungan lapangan dan monitoring daring",
    output: "Data tervalidasi dan catatan quality control",
  },
  {
    code: "KEG-03",
    name: "Analisis dan Diseminasi",
    metode: "Analisis data, penyusunan laporan, dan paparan",
    output: "Laporan, dashboard, dan materi diseminasi",
  },
] as const;

const STATUS_SEQUENCE = ["TODO", "IN_PROGRESS", "REVIEW", "DONE", "BLOCKED", "DONE"] as const;
const KATEGORI_SEQUENCE = [
  "RAPAT_INTERNAL",
  "PENGUMPULAN_DATA",
  "QUALITY_CONTROL",
  "DOKUMEN_LAPORAN",
  "DISEMINASI",
  "PENGEMBANGAN_APLIKASI",
] as const;

function toDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function addDays(date: Date, days: number) {
  const nextDate = new Date(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + days);
  return nextDate;
}

function projectSuffix(project: DemoProjectFixture) {
  return project.proyekCode.replace("PRJ-", "");
}

async function ensureUser(account: (typeof DEMO_ACCOUNTS)[number]) {
  const password = await passwordHasher.hash(account.password);
  return prisma.user.upsert({
    where: { email: account.email },
    update: {
      password,
      name: account.name,
      isActive: true,
      deletedAt: null,
      emailVerified: new Date(),
    },
    create: {
      email: account.email,
      password,
      name: account.name,
      isActive: true,
      emailVerified: new Date(),
    },
  });
}

async function ensurePegawai(
  account: (typeof DEMO_ACCOUNTS)[number],
  user: UserRow,
  unitKerjaId: string,
  atasanId?: string,
) {
  return prisma.pegawai.upsert({
    where: { userId: user.id },
    update: {
      unitKerjaId,
      role: account.pegawai.role,
      nip: account.pegawai.nip,
      nipBps: account.pegawai.nipBps,
      namaLengkap: account.pegawai.namaLengkap,
      email: account.email,
      nomorHp: account.pegawai.nomorHp,
      jabatan: account.pegawai.jabatan,
      jenisJabatan: account.pegawai.jenisJabatan,
      golongan: account.pegawai.golongan,
      atasanId: atasanId ?? null,
      tanggalMasuk: toDate(account.pegawai.tanggalMasuk),
      status: "AKTIF",
      deletedAt: null,
    },
    create: {
      userId: user.id,
      unitKerjaId,
      role: account.pegawai.role,
      nip: account.pegawai.nip,
      nipBps: account.pegawai.nipBps,
      namaLengkap: account.pegawai.namaLengkap,
      email: account.email,
      nomorHp: account.pegawai.nomorHp,
      jabatan: account.pegawai.jabatan,
      jenisJabatan: account.pegawai.jenisJabatan,
      golongan: account.pegawai.golongan,
      atasanId: atasanId ?? null,
      tanggalMasuk: toDate(account.pegawai.tanggalMasuk),
      status: "AKTIF",
    },
  });
}

async function ensureTim(
  key: string,
  name: string,
  description: string,
  unitKerjaId: string,
  periodeId: string,
) {
  const kipappTimId = `DEMO-${key.toUpperCase()}`;
  const existing =
    (await prisma.tim.findUnique({ where: { kipappTimId } })) ??
    (await prisma.tim.findFirst({ where: { name, deletedAt: null } }));

  if (existing) {
    return prisma.tim.update({
      where: { id: existing.id },
      data: {
        name,
        description,
        isActive: true,
        unitKerjaId,
        periodeId,
        kipappTimId,
        deletedAt: null,
      },
    });
  }

  return prisma.tim.create({
    data: {
      name,
      description,
      isActive: true,
      unitKerjaId,
      periodeId,
      kipappTimId,
    },
  });
}

async function ensureAnggotaTim(timId: string, pegawaiId: string, isKetua: boolean) {
  const existing = await prisma.anggotaTim.findFirst({
    where: { timId, pegawaiId, deletedAt: null },
  });

  if (existing) {
    await prisma.anggotaTim.update({ where: { id: existing.id }, data: { isKetua } });
    return;
  }

  await addTeamMembership(prisma, { timId, pegawaiId, isKetua });
}

async function ensureIku(
  project: DemoProjectFixture,
  periodeId: string,
  timId: string,
  unitKerjaId: string,
  sortOrder: number,
) {
  const existing = await prisma.iKU.findFirst({
    where: { periodeId, code: project.ikuCode, deletedAt: null },
  });

  if (existing) {
    return prisma.iKU.update({
      where: { id: existing.id },
      data: {
        timId,
        unitKerjaId,
        name: project.ikuName,
        target: project.ikuTarget,
        sortOrder,
      },
    });
  }

  return prisma.iKU.create({
    data: {
      periodeId,
      timId,
      unitKerjaId,
      code: project.ikuCode,
      name: project.ikuName,
      description: `IKU demo untuk ${project.proyekName}`,
      target: project.ikuTarget,
      sortOrder,
    },
  });
}

async function ensureRkKetua(
  project: DemoProjectFixture,
  iku: IkuRow,
  tim: TimRow,
  sortOrder: number,
) {
  const existing = await prisma.rKKetua.findFirst({
    where: { ikuId: iku.id, code: project.rkKetuaCode, deletedAt: null },
  });

  if (existing) {
    return prisma.rKKetua.update({
      where: { id: existing.id },
      data: {
        timId: tim.id,
        name: project.rkKetuaName,
        description: `Rencana kinerja ketua tim untuk ${project.proyekName}`,
        status: "DISETUJUI",
        sortOrder,
      },
    });
  }

  return prisma.rKKetua.create({
    data: {
      ikuId: iku.id,
      timId: tim.id,
      code: project.rkKetuaCode,
      name: project.rkKetuaName,
      description: `Rencana kinerja ketua tim untuk ${project.proyekName}`,
      status: "DISETUJUI",
      sortOrder,
    },
  });
}

async function ensureProyek(project: DemoProjectFixture, rkKetua: RkKetuaRow, sortOrder: number) {
  const existing = await prisma.proyek.findFirst({
    where: { rkKetuaId: rkKetua.id, code: project.proyekCode, deletedAt: null },
  });

  if (existing) {
    return prisma.proyek.update({
      where: { id: existing.id },
      data: {
        name: project.proyekName,
        description: project.description,
        status: "BERJALAN",
        startDate: toDate(project.startDate),
        endDate: toDate(project.endDate),
        sortOrder,
      },
    });
  }

  return prisma.proyek.create({
    data: {
      rkKetuaId: rkKetua.id,
      code: project.proyekCode,
      name: project.proyekName,
      description: project.description,
      status: "BERJALAN",
      startDate: toDate(project.startDate),
      endDate: toDate(project.endDate),
      sortOrder,
    },
  });
}

async function ensureProyekPic(proyekId: string, pegawaiId: string, addedById: string) {
  await prisma.proyekPIC.updateMany({ where: { proyekId }, data: { isPrimary: false } });
  await prisma.proyekPIC.upsert({
    where: { proyekId_pegawaiId: { proyekId, pegawaiId } },
    update: { isPrimary: true, peran: "Ketua Tim", addedById },
    create: { proyekId, pegawaiId, isPrimary: true, peran: "Ketua Tim", addedById },
  });
}

async function ensureRkAnggota(
  proyek: ProyekRow,
  project: DemoProjectFixture,
  template: (typeof RK_ANGGOTA_TEMPLATES)[number],
  sortOrder: number,
) {
  const suffix = projectSuffix(project);
  const code = `RKA-${suffix}-${template.codeSuffix}`;
  const existing = await prisma.rKAnggota.findFirst({
    where: { proyekId: proyek.id, code, deletedAt: null },
  });

  if (existing) {
    return prisma.rKAnggota.update({
      where: { id: existing.id },
      data: {
        name: `${template.name} - ${project.proyekName}`,
        description: template.description,
        status: "DISETUJUI",
        sortOrder,
      },
    });
  }

  return prisma.rKAnggota.create({
    data: {
      proyekId: proyek.id,
      code,
      name: `${template.name} - ${project.proyekName}`,
      description: template.description,
      status: "DISETUJUI",
      sortOrder,
    },
  });
}

async function ensureAnggotaRkAnggota(rkAnggotaId: string, pegawaiId: string) {
  const existing = await prisma.anggotaRKAnggota.findFirst({
    where: { rkAnggotaId, pegawaiId, deletedAt: null },
  });
  if (!existing) {
    await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId, pegawaiId } });
  }
}

async function ensureKegiatan(
  proyek: ProyekRow,
  project: DemoProjectFixture,
  template: (typeof KEGIATAN_TEMPLATES)[number],
  sortOrder: number,
) {
  const existing = await prisma.kegiatan.findFirst({
    where: { proyekId: proyek.id, code: template.code, deletedAt: null },
  });

  const startDate = addDays(toDate(project.startDate), (sortOrder - 1) * 35);
  const endDate = addDays(startDate, 30);

  if (existing) {
    return prisma.kegiatan.update({
      where: { id: existing.id },
      data: {
        name: `${template.name} - ${project.proyekName}`,
        description: `Kegiatan ${template.name.toLowerCase()} untuk ${project.proyekName}.`,
        lokasi: project.lokasi,
        output: template.output,
        metode: template.metode,
        catatan: "Data demo hasil seed Kinara.",
        startDate,
        endDate,
        sortOrder,
      },
    });
  }

  return prisma.kegiatan.create({
    data: {
      proyekId: proyek.id,
      code: template.code,
      name: `${template.name} - ${project.proyekName}`,
      description: `Kegiatan ${template.name.toLowerCase()} untuk ${project.proyekName}.`,
      lokasi: project.lokasi,
      output: template.output,
      metode: template.metode,
      catatan: "Data demo hasil seed Kinara.",
      startDate,
      endDate,
      sortOrder,
    },
  });
}

async function ensureBahan(unitKerjaId: string, createdById: string) {
  const bahanByJudul = new Map<string, BahanRow>();

  for (const sample of DEMO_BAHAN) {
    const existing = await prisma.bahan.findFirst({
      where: { unitKerjaId, judul: sample.judul, deletedAt: null },
    });

    const bahan = existing
      ? await prisma.bahan.update({
          where: { id: existing.id },
          data: {
            deskripsi: sample.deskripsi,
            url: sample.url,
            tags: [...sample.tags],
            scope: "UNIT",
            createdById,
          },
        })
      : await prisma.bahan.create({
          data: {
            unitKerjaId,
            createdById,
            judul: sample.judul,
            deskripsi: sample.deskripsi,
            url: sample.url,
            tags: [...sample.tags],
            scope: "UNIT",
          },
        });

    bahanByJudul.set(sample.judul, bahan);
  }

  return bahanByJudul;
}

async function ensureActivityLog(entityType: string, entityId: string, actorId: string, comment: string) {
  const existing = await prisma.activityLog.findFirst({
    where: { entityType, entityId, actorId, verb: "seed", comment },
  });

  if (!existing) {
    await prisma.activityLog.create({
      data: {
        entityType,
        entityId,
        actorId,
        verb: "seed",
        comment,
        metadata: { source: "demo-seed" },
        epoch: Date.now(),
      },
    });
  }
}

async function ensureNotification(userId: string, title: string, message: string, link: string) {
  const existing = await prisma.notification.findFirst({ where: { userId, title, link } });
  if (!existing) {
    await prisma.notification.create({ data: { userId, title, message, link } });
  }
}

async function ensureSiklus(
  timId: string,
  periodeId: string,
  ketuaPegawaiId: string,
  jenis: "MINGGUAN" | "BULANAN",
  startDate: Date,
  endDate: Date,
  status: "DRAFT" | "DIRILIS" | "BERJALAN" | "DITUTUP",
  scheduledReleaseAt?: Date,
) {
  const existing = await prisma.siklusPenugasan.findFirst({
    where: { timId, jenis, startDate, deletedAt: null },
  });

  const data = {
    periodeKinerjaId: periodeId,
    endDate,
    status,
    scheduledReleaseAt: scheduledReleaseAt ?? null,
    releasedAt: status === "DRAFT" ? null : addDays(startDate, 0),
    releasedById: status === "DRAFT" ? null : ketuaPegawaiId,
  };

  if (existing) {
    return prisma.siklusPenugasan.update({ where: { id: existing.id }, data });
  }

  return prisma.siklusPenugasan.create({
    data: {
      timId,
      jenis,
      startDate,
      ...data,
    },
  });
}

async function ensureAktivitas(
  rkAnggota: RkAnggotaRow,
  kegiatan: KegiatanRow,
  siklus: SiklusRow,
  categoryId: string | undefined,
  ketuaPegawaiId: string,
  anggotaPegawaiId: string,
  sequence: number,
) {
  const status = STATUS_SEQUENCE[sequence % STATUS_SEQUENCE.length];
  const code = `AKT-${String(sequence + 1).padStart(2, "0")}`;
  const existing = await prisma.aktivitas.findFirst({
    where: {
      rkAnggotaId: rkAnggota.id,
      kegiatanId: kegiatan.id,
      code,
      deletedAt: null,
    },
  });

  const isDone = status === "DONE";
  const isReview = status === "REVIEW";
  const origin = sequence % 5 === 0 ? "BOTTOM_UP" : "TOP_DOWN";
  const startDate = kegiatan.startDate ?? addDays(toDate("2026-01-01"), sequence * 3);
  const dueDate = kegiatan.endDate ?? addDays(startDate, 14);

  const data = {
    siklusId: siklus.id,
    kategoriPekerjaanId: categoryId,
    name: `${kegiatan.name.split(" - ")[0]} (${rkAnggota.code})`,
    description: `Aktivitas demo untuk ${rkAnggota.name}.`,
    status,
    origin,
    approvalStatus: origin === "BOTTOM_UP" ? (isReview ? "USULAN" : "DISETUJUI") : null,
    approvedById: origin === "BOTTOM_UP" && !isReview ? ketuaPegawaiId : null,
    approvedAt: origin === "BOTTOM_UP" && !isReview ? addDays(startDate, 1) : null,
    tipePeriode: sequence % 7 === 0 ? "LINTAS_PERIODE" : "PERIODIK",
    startDate,
    dueDate,
    completedAt: isDone ? addDays(dueDate, -2) : null,
    rentangNilai: isDone ? "NILAI_90_95" : null,
    dinilaiById: isDone ? ketuaPegawaiId : null,
    dinilaiAt: isDone ? addDays(dueDate, -1) : null,
    output: sequence % 2 === 0 ? "LAPORAN" : "DOKUMEN_ADMINISTRASI",
    jumlahTarget: sequence % 3 === 0 ? 2 : 1,
    satuanTarget: sequence % 2 === 0 ? "DOKUMEN" : "KEGIATAN",
    sortOrder: sequence + 1,
  } as const;

  const aktivitas = existing
    ? await prisma.aktivitas.update({ where: { id: existing.id }, data })
    : await prisma.aktivitas.create({
        data: {
          rkAnggotaId: rkAnggota.id,
          kegiatanId: kegiatan.id,
          code,
          ...data,
        },
      });

  if (isDone || isReview) {
    const lampiranTitle = `Bukti ${aktivitas.code} - ${rkAnggota.code}`;
    const existingLampiran = await prisma.aktivitasLampiran.findFirst({
      where: { aktivitasId: aktivitas.id, judul: lampiranTitle, deletedAt: null },
    });
    const lampiranData = {
      jenis: "DOKUMEN" as const,
      judul: lampiranTitle,
      url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
      status: isDone ? ("APPROVED" as const) : ("PENDING" as const),
      uploadedById: anggotaPegawaiId,
      verifiedById: isDone ? ketuaPegawaiId : null,
      verifiedAt: isDone ? addDays(dueDate, -1) : null,
    };

    if (existingLampiran) {
      await prisma.aktivitasLampiran.update({ where: { id: existingLampiran.id }, data: lampiranData });
    } else {
      await prisma.aktivitasLampiran.create({
        data: { aktivitasId: aktivitas.id, ...lampiranData },
      });
    }
  }

  return aktivitas;
}

async function main() {
  assertSeedTarget(process.env.DATABASE_URL);
  validateDemoSeedFixture();
  console.log("Starting database seed...");

  await prisma.user.updateMany({
    where: { email: "admin@example.com" },
    data: { email: "admin@kinara.dev" },
  });

  const usersByKey = new Map<string, UserRow>();
  for (const account of DEMO_ACCOUNTS) {
    usersByKey.set(account.key, await ensureUser(account));
  }

  const adminUser = usersByKey.get("admin");
  if (!adminUser) throw new Error("Admin demo account tidak ditemukan");

  let unitKerja = await prisma.unitKerja.findFirst({
    where: { slug: DEMO_UNIT_KERJA.slug, deletedAt: null },
  });

  if (unitKerja) {
    unitKerja = await prisma.unitKerja.update({
      where: { id: unitKerja.id },
      data: {
        ...DEMO_UNIT_KERJA,
        kepalaId: adminUser.id,
        createdById: adminUser.id,
      },
    });
  } else {
    unitKerja = await prisma.unitKerja.create({
      data: {
        ...DEMO_UNIT_KERJA,
        kepalaId: adminUser.id,
        createdById: adminUser.id,
      },
    });
  }

  const pegawaiByKey = new Map<string, PegawaiRow>();
  const adminAccount = DEMO_ACCOUNTS.find((account) => account.key === "admin");
  if (!adminAccount) throw new Error("Fixture admin tidak ditemukan");
  const adminPegawai = await ensurePegawai(adminAccount, adminUser, unitKerja.id);
  pegawaiByKey.set("admin", adminPegawai);

  for (const account of DEMO_ACCOUNTS.filter((row) => row.kind === "ketua")) {
    const user = usersByKey.get(account.key);
    if (!user) throw new Error(`User ${account.key} tidak ditemukan`);
    pegawaiByKey.set(account.key, await ensurePegawai(account, user, unitKerja.id, adminPegawai.id));
  }

  for (const account of DEMO_ACCOUNTS.filter((row) => row.kind === "anggota")) {
    const user = usersByKey.get(account.key);
    if (!user) throw new Error(`User ${account.key} tidak ditemukan`);
    pegawaiByKey.set(account.key, await ensurePegawai(account, user, unitKerja.id, adminPegawai.id));
  }

  let periode = await prisma.periodeKinerja.findFirst({
    where: { year: 2026, deletedAt: null },
  });

  if (periode) {
    periode = await prisma.periodeKinerja.update({
      where: { id: periode.id },
      data: {
        name: "Tahun 2026",
        startDate: toDate("2026-01-01"),
        endDate: toDate("2026-12-31"),
        status: "AKTIF",
        isActive: true,
        createdById: adminUser.id,
      },
    });
  } else {
    periode = await prisma.periodeKinerja.create({
      data: {
        name: "Tahun 2026",
        year: 2026,
        jenis: "TAHUNAN",
        startDate: toDate("2026-01-01"),
        endDate: toDate("2026-12-31"),
        status: "AKTIF",
        isActive: true,
        createdById: adminUser.id,
      },
    });
  }

  await seedWilayahKaltara(prisma);
  await seedJabatanKipapp(prisma);
  await seedKategoriPekerjaan(prisma);
  await seedUnitKerjaHierarchy(prisma);

  // Bahan.createdById menyimpan ID Pegawai (beda dengan createdById model lain yang merujuk User).
  const bahanByJudul = await ensureBahan(unitKerja.id, adminPegawai.id);
  const kategoriRows = await prisma.kategoriPekerjaan.findMany({ where: { deletedAt: null } });
  const kategoriByKode = new Map(kategoriRows.map((row) => [row.kode, row.id]));

  let projectCounter = 0;
  let rkCounter = 0;
  let kegiatanCounter = 0;
  let aktivitasCounter = 0;

  for (const teamFixture of DEMO_TEAMS) {
    const ketuaPegawai = pegawaiByKey.get(teamFixture.ketuaKey);
    const ketuaUser = usersByKey.get(teamFixture.ketuaKey);
    if (!ketuaPegawai || !ketuaUser) {
      throw new Error(`Ketua ${teamFixture.ketuaKey} tidak ditemukan`);
    }

    const tim = await ensureTim(
      teamFixture.key,
      teamFixture.name,
      teamFixture.description,
      unitKerja.id,
      periode.id,
    );

    await prisma.anggotaTim.updateMany({
      where: { timId: tim.id, pegawaiId: { not: ketuaPegawai.id }, isKetua: true, deletedAt: null },
      data: { isKetua: false },
    });
    await ensureAnggotaTim(tim.id, ketuaPegawai.id, true);

    for (const anggotaKey of teamFixture.anggotaKeys) {
      const account = DEMO_ACCOUNTS.find((row) => row.key === anggotaKey);
      const user = usersByKey.get(anggotaKey);
      const pegawai = pegawaiByKey.get(anggotaKey);
      if (!account || !user || !pegawai) throw new Error(`Anggota ${anggotaKey} tidak ditemukan`);

      const updatedPegawai = await ensurePegawai(account, user, unitKerja.id, ketuaPegawai.id);
      pegawaiByKey.set(anggotaKey, updatedPegawai);
      await ensureAnggotaTim(tim.id, updatedPegawai.id, false);
    }

    const teamBahan = Array.from(bahanByJudul.values()).slice(0, 3);
    for (const bahan of teamBahan) {
      await prisma.timBahan.upsert({
        where: { timId_bahanId: { timId: tim.id, bahanId: bahan.id } },
        update: { catatan: `Bahan referensi untuk ${tim.name}`, addedById: ketuaUser.id },
        create: {
          timId: tim.id,
          bahanId: bahan.id,
          catatan: `Bahan referensi untuk ${tim.name}`,
          addedById: ketuaUser.id,
        },
      });
    }

    const weeklyReleased = await ensureSiklus(
      tim.id,
      periode.id,
      ketuaPegawai.id,
      "MINGGUAN",
      toDate("2026-06-01"),
      toDate("2026-06-07"),
      "DIRILIS",
    );
    await ensureSiklus(
      tim.id,
      periode.id,
      ketuaPegawai.id,
      "MINGGUAN",
      toDate("2026-06-08"),
      toDate("2026-06-14"),
      "DRAFT",
      new Date("2026-06-08T07:00:00.000Z"),
    );
    await ensureSiklus(
      tim.id,
      periode.id,
      ketuaPegawai.id,
      "BULANAN",
      toDate("2026-06-01"),
      toDate("2026-06-30"),
      "BERJALAN",
    );

    for (const project of teamFixture.projects) {
      projectCounter++;
      const iku = await ensureIku(project, periode.id, tim.id, unitKerja.id, projectCounter);
      const rkKetua = await ensureRkKetua(project, iku, tim, projectCounter);
      const proyek = await ensureProyek(project, rkKetua, projectCounter);
      await ensureProyekPic(proyek.id, ketuaPegawai.id, ketuaUser.id);
      await ensureActivityLog("proyek", proyek.id, ketuaUser.id, `Seed demo ${proyek.code}`);

      for (const bahan of Array.from(bahanByJudul.values()).slice(projectCounter % 2, projectCounter % 2 + 3)) {
        await prisma.proyekBahan.upsert({
          where: { proyekId_bahanId: { proyekId: proyek.id, bahanId: bahan.id } },
          update: { catatan: `Referensi proyek ${proyek.code}`, addedById: ketuaUser.id },
          create: {
            proyekId: proyek.id,
            bahanId: bahan.id,
            catatan: `Referensi proyek ${proyek.code}`,
            addedById: ketuaUser.id,
          },
        });
      }

      const kegiatanRows: KegiatanRow[] = [];
      for (const [kegiatanIndex, kegiatanTemplate] of KEGIATAN_TEMPLATES.entries()) {
        const kegiatan = await ensureKegiatan(proyek, project, kegiatanTemplate, kegiatanIndex + 1);
        kegiatanRows.push(kegiatan);
        kegiatanCounter++;

        const bahan = Array.from(bahanByJudul.values())[kegiatanIndex % bahanByJudul.size];
        await prisma.kegiatanBahan.upsert({
          where: { kegiatanId_bahanId: { kegiatanId: kegiatan.id, bahanId: bahan.id } },
          update: { catatan: `Bahan kegiatan ${kegiatan.code}`, addedById: ketuaUser.id },
          create: {
            kegiatanId: kegiatan.id,
            bahanId: bahan.id,
            catatan: `Bahan kegiatan ${kegiatan.code}`,
            addedById: ketuaUser.id,
          },
        });
      }

      for (const [rkIndex, rkTemplate] of RK_ANGGOTA_TEMPLATES.entries()) {
        const rkAnggota = await ensureRkAnggota(proyek, project, rkTemplate, rkIndex + 1);
        rkCounter++;

        const primaryAnggotaKey = teamFixture.anggotaKeys[(projectCounter + rkIndex) % teamFixture.anggotaKeys.length];
        const secondaryAnggotaKey = teamFixture.anggotaKeys[
          (projectCounter + rkIndex + 1) % teamFixture.anggotaKeys.length
        ];
        const primaryAnggota = pegawaiByKey.get(primaryAnggotaKey);
        const secondaryAnggota = pegawaiByKey.get(secondaryAnggotaKey);
        if (!primaryAnggota || !secondaryAnggota) throw new Error("Pegawai RK anggota tidak ditemukan");

        await ensureAnggotaRkAnggota(rkAnggota.id, primaryAnggota.id);
        await ensureAnggotaRkAnggota(rkAnggota.id, secondaryAnggota.id);

        for (const [kegiatanIndex, kegiatan] of kegiatanRows.entries()) {
          const categoryCode = KATEGORI_SEQUENCE[(aktivitasCounter + kegiatanIndex) % KATEGORI_SEQUENCE.length];
          await ensureAktivitas(
            rkAnggota,
            kegiatan,
            weeklyReleased,
            kategoriByKode.get(categoryCode),
            ketuaPegawai.id,
            primaryAnggota.id,
            aktivitasCounter,
          );
          aktivitasCounter++;
        }
      }
    }

    await ensureNotification(
      ketuaUser.id,
      `Ringkasan ${teamFixture.name}`,
      "Dataset demo sudah menyiapkan proyek, RK anggota, kegiatan, dan aktivitas untuk tim ini.",
      "/dashboard",
    );

    for (const anggotaKey of teamFixture.anggotaKeys) {
      const user = usersByKey.get(anggotaKey);
      if (!user) continue;
      await ensureNotification(
        user.id,
        `Penugasan ${teamFixture.name}`,
        "Anda memiliki aktivitas demo pada RK anggota tim.",
        "/aktivitas",
      );
    }
  }

  await seedTestAccounts(prisma);

  const summary = getDemoSeedSummary();
  console.log("\nDatabase seeding completed successfully.");
  console.log(
    `Dataset: ${summary.admin} admin, ${summary.ketua} ketua, ${summary.anggota} anggota, ` +
      `${summary.teams} tim, ${projectCounter} proyek, ${rkCounter} RK anggota, ` +
      `${kegiatanCounter} kegiatan, ${aktivitasCounter} aktivitas.`,
  );
  console.log("\nSample Login Credentials:");
  for (const account of DEMO_ACCOUNTS) {
    console.log(`- ${account.roleLabel}: ${account.email} / ${account.password}`);
  }
  console.log(`\nAkun uji (sandi ${TEST_PASSWORD}): ${TEST_ACCOUNTS.map((account) => account.email).join(", ")}`);
}

main()
  .catch((error) => {
    console.error("Error seeding database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
