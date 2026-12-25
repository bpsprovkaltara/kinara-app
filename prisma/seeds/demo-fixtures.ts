export type DemoAccountKind = "admin" | "ketua" | "anggota";

export interface DemoAccountFixture {
  key: string;
  kind: DemoAccountKind;
  roleLabel: string;
  email: string;
  password: string;
  name: string;
  pegawai: {
    nip: string;
    nipBps: string;
    namaLengkap: string;
    nomorHp: string;
    jabatan: string;
    jenisJabatan: "JPT" | "ADMINISTRATOR" | "PENGAWAS" | "PELAKSANA" | "FUNGSIONAL";
    golongan: string;
    role: "KEPALA" | "UMUM" | "ATASAN" | "PEGAWAI" | "AUDITOR";
    tanggalMasuk: string;
  };
}

export interface DemoProjectFixture {
  ikuCode: string;
  ikuName: string;
  ikuTarget: number;
  rkKetuaCode: string;
  rkKetuaName: string;
  proyekCode: string;
  proyekName: string;
  description: string;
  startDate: string;
  endDate: string;
  lokasi: string;
}

export interface DemoTeamFixture {
  key: string;
  name: string;
  description: string;
  ketuaKey: string;
  anggotaKeys: string[];
  projects: DemoProjectFixture[];
}

const ketuaNames = [
  "Siti Rahayu, S.T., M.T.",
  "Dimas Prasetyo, S.Si.",
  "Laras Wulandari, M.Stat.",
  "Rizky Maulana, S.Kom.",
] as const;

const anggotaNames = [
  "Budi Santoso, S.Pd.",
  "Maya Kartika, S.Stat.",
  "Fajar Nugroho, A.Md.",
  "Nadia Putri, S.E.",
  "Andi Saputra, S.Kom.",
  "Tika Lestari, S.Sos.",
  "Rama Wijaya, S.T.",
  "Intan Permata, A.Md.Stat.",
  "Yoga Firmansyah, S.Kom.",
  "Dewi Anggraini, S.E.",
  "Hendra Kusuma, S.Stat.",
  "Anisa Rahma, A.Md.",
] as const;

export const DEMO_ACCOUNTS: DemoAccountFixture[] = [
  {
    key: "admin",
    kind: "admin",
    roleLabel: "Admin (KEPALA)",
    email: "admin@kinara.dev",
    password: "admin123",
    name: "Administrator Kinara",
    pegawai: {
      nip: "197801012001121001",
      nipBps: "197801011",
      namaLengkap: "Dr. Ahmad Sudrajat, M.Pd.",
      nomorHp: "081200000001",
      jabatan: "Kepala BPS Provinsi Kalimantan Utara",
      jenisJabatan: "JPT",
      golongan: "IV/c",
      role: "KEPALA",
      tanggalMasuk: "2001-12-01",
    },
  },
  ...ketuaNames.map((namaLengkap, index): DemoAccountFixture => {
    const ordinal = index + 1;
    return {
      key: `ketua${ordinal}`,
      kind: "ketua",
      roleLabel: `Ketua Tim ${ordinal}`,
      email: `ketua${ordinal}@kinara.dev`,
      password: `ketua${ordinal}`,
      name: namaLengkap.replace(/,.*$/, ""),
      pegawai: {
        nip: `198${ordinal}0101201001${String(ordinal).padStart(4, "0")}`,
        nipBps: `198${ordinal}0101${ordinal}`,
        namaLengkap,
        nomorHp: `08121000000${ordinal}`,
        jabatan: ordinal % 2 === 0 ? "Statistisi Ahli Muda" : "Statistisi Ahli Madya",
        jenisJabatan: "FUNGSIONAL",
        golongan: ordinal % 2 === 0 ? "III/c" : "IV/a",
        role: "ATASAN",
        tanggalMasuk: `201${ordinal}-01-15`,
      },
    };
  }),
  ...anggotaNames.map((namaLengkap, index): DemoAccountFixture => {
    const ordinal = index + 1;
    return {
      key: `anggota${ordinal}`,
      kind: "anggota",
      roleLabel: `Anggota ${ordinal}`,
      email: `anggota${ordinal}@kinara.dev`,
      password: `anggota${ordinal}`,
      name: namaLengkap.replace(/,.*$/, ""),
      pegawai: {
        nip: `199${(index % 6) + 1}0201202203${String(ordinal).padStart(4, "0")}`,
        nipBps: `199${(index % 6) + 1}0201${String(ordinal).padStart(2, "0")}`,
        namaLengkap,
        nomorHp: `0812200000${String(ordinal).padStart(2, "0")}`,
        jabatan: index % 3 === 0 ? "Statistisi Pelaksana" : "Pranata Komputer Pelaksana",
        jenisJabatan: index % 4 === 0 ? "FUNGSIONAL" : "PELAKSANA",
        golongan: index % 3 === 0 ? "III/a" : "II/d",
        role: "PEGAWAI",
        tanggalMasuk: `202${(index % 4) + 1}-03-01`,
      },
    };
  }),
];

export const DEMO_TEAMS: DemoTeamFixture[] = [
  {
    key: "sosial",
    name: "Tim Statistik Sosial",
    description: "Mengelola survei sosial, kemiskinan, dan indikator kesejahteraan rakyat.",
    ketuaKey: "ketua1",
    anggotaKeys: ["anggota1", "anggota2", "anggota3"],
    projects: [
      {
        ikuCode: "IKU-SOS-01",
        ikuName: "Meningkatkan kualitas data sosial rumah tangga",
        ikuTarget: 92,
        rkKetuaCode: "RKK-SOS-01",
        rkKetuaName: "Penguatan Survei Sosial Ekonomi 2026",
        proyekCode: "PRJ-SOS-01",
        proyekName: "Survei Sosial Ekonomi Rumah Tangga",
        description: "Pendataan dan pengolahan indikator sosial ekonomi kabupaten/kota.",
        startDate: "2026-01-15",
        endDate: "2026-06-30",
        lokasi: "Tarakan dan Bulungan",
      },
      {
        ikuCode: "IKU-SOS-02",
        ikuName: "Mempercepat diseminasi indikator kemiskinan",
        ikuTarget: 88,
        rkKetuaCode: "RKK-SOS-02",
        rkKetuaName: "Publikasi Indikator Kemiskinan Daerah",
        proyekCode: "PRJ-SOS-02",
        proyekName: "Dashboard Kemiskinan dan Ketimpangan",
        description: "Penyusunan dashboard tematik untuk pimpinan daerah.",
        startDate: "2026-03-01",
        endDate: "2026-09-30",
        lokasi: "Provinsi Kalimantan Utara",
      },
    ],
  },
  {
    key: "produksi",
    name: "Tim Statistik Produksi",
    description: "Mengelola statistik pertanian, industri, energi, dan konstruksi.",
    ketuaKey: "ketua2",
    anggotaKeys: ["anggota4", "anggota5", "anggota6"],
    projects: [
      {
        ikuCode: "IKU-PROD-01",
        ikuName: "Meningkatkan akurasi data produksi strategis",
        ikuTarget: 90,
        rkKetuaCode: "RKK-PROD-01",
        rkKetuaName: "Pemutakhiran Statistik Produksi Strategis",
        proyekCode: "PRJ-PROD-01",
        proyekName: "Survei Produksi Tanaman Pangan",
        description: "Pengumpulan dan validasi data produksi pangan utama.",
        startDate: "2026-02-01",
        endDate: "2026-07-31",
        lokasi: "Nunukan dan Malinau",
      },
      {
        ikuCode: "IKU-PROD-02",
        ikuName: "Menguatkan statistik industri dan energi",
        ikuTarget: 86,
        rkKetuaCode: "RKK-PROD-02",
        rkKetuaName: "Integrasi Data Industri dan Energi",
        proyekCode: "PRJ-PROD-02",
        proyekName: "Direktori Industri dan Energi",
        description: "Pemutakhiran direktori usaha industri, energi, dan konstruksi.",
        startDate: "2026-04-01",
        endDate: "2026-10-31",
        lokasi: "Tarakan",
      },
    ],
  },
  {
    key: "distribusi",
    name: "Tim Statistik Distribusi",
    description: "Mengelola statistik harga, perdagangan, transportasi, dan pariwisata.",
    ketuaKey: "ketua3",
    anggotaKeys: ["anggota7", "anggota8", "anggota9"],
    projects: [
      {
        ikuCode: "IKU-DIST-01",
        ikuName: "Meningkatkan ketepatan waktu data harga",
        ikuTarget: 94,
        rkKetuaCode: "RKK-DIST-01",
        rkKetuaName: "Pemantauan Harga dan Inflasi Mingguan",
        proyekCode: "PRJ-DIST-01",
        proyekName: "Monitoring Harga Komoditas Strategis",
        description: "Pemantauan harga komoditas strategis dan penyusunan ringkasan inflasi.",
        startDate: "2026-01-08",
        endDate: "2026-12-20",
        lokasi: "Pasar pantauan Kaltara",
      },
      {
        ikuCode: "IKU-DIST-02",
        ikuName: "Memperluas cakupan statistik pariwisata",
        ikuTarget: 84,
        rkKetuaCode: "RKK-DIST-02",
        rkKetuaName: "Penguatan Statistik Pariwisata Daerah",
        proyekCode: "PRJ-DIST-02",
        proyekName: "Survei Akomodasi dan Pariwisata",
        description: "Pendataan akomodasi, tingkat hunian, dan destinasi prioritas.",
        startDate: "2026-05-01",
        endDate: "2026-11-30",
        lokasi: "Tarakan dan Tanjung Selor",
      },
    ],
  },
  {
    key: "ipds",
    name: "Tim IPDS dan Integrasi Data",
    description: "Mengelola infrastruktur data, aplikasi, metadata, dan integrasi layanan.",
    ketuaKey: "ketua4",
    anggotaKeys: ["anggota10", "anggota11", "anggota12"],
    projects: [
      {
        ikuCode: "IKU-IPDS-01",
        ikuName: "Meningkatkan keandalan layanan data internal",
        ikuTarget: 95,
        rkKetuaCode: "RKK-IPDS-01",
        rkKetuaName: "Modernisasi Layanan Data Internal",
        proyekCode: "PRJ-IPDS-01",
        proyekName: "Portal Metadata dan Dashboard Internal",
        description: "Pengembangan portal metadata dan dashboard operasional lintas tim.",
        startDate: "2026-02-15",
        endDate: "2026-08-31",
        lokasi: "Kantor BPS Provinsi",
      },
      {
        ikuCode: "IKU-IPDS-02",
        ikuName: "Memperkuat tata kelola integrasi KIPAPP",
        ikuTarget: 89,
        rkKetuaCode: "RKK-IPDS-02",
        rkKetuaName: "Integrasi Data Kinerja dan Penugasan",
        proyekCode: "PRJ-IPDS-02",
        proyekName: "Sinkronisasi KIPAPP dan Kinara",
        description: "Pemetaan, validasi, dan sinkronisasi struktur kinerja dari KIPAPP.",
        startDate: "2026-03-15",
        endDate: "2026-12-15",
        lokasi: "Kantor BPS Provinsi",
      },
    ],
  },
];

export function getDemoSeedSummary() {
  const projects = DEMO_TEAMS.reduce((total, team) => total + team.projects.length, 0);

  return {
    admin: DEMO_ACCOUNTS.filter((account) => account.kind === "admin").length,
    ketua: DEMO_ACCOUNTS.filter((account) => account.kind === "ketua").length,
    anggota: DEMO_ACCOUNTS.filter((account) => account.kind === "anggota").length,
    teams: DEMO_TEAMS.length,
    projects,
    rkAnggota: projects * 2,
    kegiatan: projects * 3,
    aktivitas: projects * 6,
  };
}

export function validateDemoSeedFixture() {
  const emails = new Set<string>();
  const nips = new Set<string>();

  for (const account of DEMO_ACCOUNTS) {
    if (emails.has(account.email)) {
      throw new Error(`Email seed duplikat: ${account.email}`);
    }
    if (nips.has(account.pegawai.nip)) {
      throw new Error(`NIP seed duplikat: ${account.pegawai.nip}`);
    }
    emails.add(account.email);
    nips.add(account.pegawai.nip);

    // Password admin harus memenuhi minimum schema login; akun bernomor tetap
    // menggunakan local-part agar fixture mudah diingat saat development.
    const expectedPassword = account.key === "admin" ? "admin123" : account.email.replace("@kinara.dev", "");
    if (account.password !== expectedPassword) {
      throw new Error(`Password ${account.email} harus mudah diingat: ${expectedPassword}`);
    }
  }

  const accountKeys = new Set(DEMO_ACCOUNTS.map((account) => account.key));
  for (const team of DEMO_TEAMS) {
    if (!accountKeys.has(team.ketuaKey)) {
      throw new Error(`Ketua tim ${team.name} tidak ditemukan`);
    }
    for (const anggotaKey of team.anggotaKeys) {
      if (!accountKeys.has(anggotaKey)) {
        throw new Error(`Anggota tim ${team.name} tidak ditemukan: ${anggotaKey}`);
      }
    }
  }
}
