import type { PrismaClient } from "@/infrastructure/database/prisma/generated-client";
import { JenisJabatan, KategoriJabatan } from "@/infrastructure/database/prisma/generated-client";

const JABATAN_SEED = [
  { kipappJabatanId: "42", nama: "Kepala BPS Provinsi", jenisJabatan: JenisJabatan.JPT, kategori: KategoriJabatan.STRUKTURAL, rumpun: null, jenjang: null },
  { kipappJabatanId: "44", nama: "Kepala Bagian Umum", jenisJabatan: JenisJabatan.ADMINISTRATOR, kategori: KategoriJabatan.STRUKTURAL, rumpun: null, jenjang: null },
  { kipappJabatanId: "47", nama: "Statistisi Pelaksana/Terampil", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_TERAMPIL, rumpun: "Statistisi", jenjang: "Pelaksana/Terampil" },
  { kipappJabatanId: "50", nama: "Statistisi Ahli Pertama", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Statistisi", jenjang: "Pertama" },
  { kipappJabatanId: "51", nama: "Statistisi Ahli Muda", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Statistisi", jenjang: "Muda" },
  { kipappJabatanId: "52", nama: "Statistisi Ahli Madya", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Statistisi", jenjang: "Madya" },
  { kipappJabatanId: "58", nama: "Pranata Komputer Ahli Pertama", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Pranata Komputer", jenjang: "Pertama" },
  { kipappJabatanId: "59", nama: "Pranata Komputer Ahli Muda", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Pranata Komputer", jenjang: "Muda" },
  { kipappJabatanId: "123", nama: "Arsiparis Ahli Pertama", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Arsiparis", jenjang: "Pertama" },
  { kipappJabatanId: "169", nama: "Analis Pengelolaan Keuangan APBN Ahli Muda", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Analis Pengelolaan Keuangan APBN", jenjang: "Muda" },
  { kipappJabatanId: "170", nama: "Analis Pengelolaan Keuangan APBN Ahli Madya", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Analis Pengelolaan Keuangan APBN", jenjang: "Madya" },
  { kipappJabatanId: "192", nama: "Pengelola Pengadaan Barang/Jasa Ahli Muda", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_AHLI, rumpun: "Pengelola Pengadaan Barang/Jasa", jenjang: "Muda" },
  { kipappJabatanId: "199", nama: "Pranata Keuangan APBN Pelaksana/Terampil", jenisJabatan: JenisJabatan.FUNGSIONAL, kategori: KategoriJabatan.FUNGSIONAL_TERAMPIL, rumpun: "Pranata Keuangan APBN", jenjang: "Pelaksana/Terampil" },
  { kipappJabatanId: "206", nama: "Pelaksana", jenisJabatan: JenisJabatan.PELAKSANA, kategori: KategoriJabatan.PELAKSANA, rumpun: null, jenjang: null },
] as const;

export async function seedJabatanKipapp(prisma: PrismaClient) {
  for (const row of JABATAN_SEED) {
    await prisma.jabatan.upsert({
      where: { kipappJabatanId: row.kipappJabatanId },
      update: {
        nama: row.nama,
        jenisJabatan: row.jenisJabatan,
        kategori: row.kategori,
        rumpun: row.rumpun,
        jenjang: row.jenjang,
      },
      create: {
        kipappJabatanId: row.kipappJabatanId,
        nama: row.nama,
        jenisJabatan: row.jenisJabatan,
        kategori: row.kategori,
        rumpun: row.rumpun,
        jenjang: row.jenjang,
      },
    });
  }
}
