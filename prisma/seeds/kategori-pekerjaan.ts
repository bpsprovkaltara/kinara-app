import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { JenisBahan } from '@/infrastructure/database/prisma/generated-client';

const KATEGORI_SEED = [
  { kode: 'RAPAT_INTERNAL', nama: 'Rapat Internal', defaultJenisBukti: JenisBahan.DOKUMEN, wajibFile: true, wajibLink: false, minLampiran: 2 },
  { kode: 'KOORDINASI_EKSTERNAL', nama: 'Koordinasi Eksternal (OPD/Instansi lain)', defaultJenisBukti: JenisBahan.DOKUMEN, wajibFile: true, wajibLink: false, minLampiran: 2 },
  { kode: 'PENGUMPULAN_DATA', nama: 'Pengumpulan Data Lapangan', defaultJenisBukti: JenisBahan.FOTO, wajibFile: true, wajibLink: false, minLampiran: 2 },
  { kode: 'ENTRI_DATA', nama: 'Pengolahan & Entri Data', defaultJenisBukti: JenisBahan.FOTO, wajibFile: true, wajibLink: true, minLampiran: 1 },
  { kode: 'DOKUMEN_LAPORAN', nama: 'Penyusunan Dokumen/Laporan', defaultJenisBukti: JenisBahan.DOKUMEN, wajibFile: true, wajibLink: true, minLampiran: 1 },
  { kode: 'PENGEMBANGAN_APLIKASI', nama: 'Pengembangan Aplikasi (IPDS)', defaultJenisBukti: JenisBahan.LINK, wajibFile: false, wajibLink: true, minLampiran: 2 },
  { kode: 'INFRA_JARINGAN', nama: 'Infrastruktur & Jaringan (IPDS)', defaultJenisBukti: JenisBahan.FOTO, wajibFile: true, wajibLink: false, minLampiran: 2 },
  { kode: 'RAPAT_DARING_PESERTA', nama: 'Rapat Daring (Peserta)', defaultJenisBukti: JenisBahan.FOTO, wajibFile: true, wajibLink: false, minLampiran: 1 },
  { kode: 'RAPAT_DARING_HOST', nama: 'Penyelenggaraan Daring (Host)', defaultJenisBukti: JenisBahan.LINK, wajibFile: true, wajibLink: true, minLampiran: 2 },
  { kode: 'PEMBINAAN', nama: 'Pembinaan & Asistensi', defaultJenisBukti: JenisBahan.DOKUMEN, wajibFile: true, wajibLink: false, minLampiran: 2 },
  { kode: 'QUALITY_CONTROL', nama: 'Quality Control / Pengawasan', defaultJenisBukti: JenisBahan.DOKUMEN, wajibFile: true, wajibLink: false, minLampiran: 2 },
  { kode: 'ADMINISTRASI', nama: 'Administrasi & Tata Usaha', defaultJenisBukti: JenisBahan.DOKUMEN, wajibFile: true, wajibLink: false, minLampiran: 1 },
  { kode: 'DISEMINASI', nama: 'Diseminasi & Publikasi', defaultJenisBukti: JenisBahan.LINK, wajibFile: false, wajibLink: true, minLampiran: 1 },
  { kode: 'PELATIHAN', nama: 'Pelatihan & Pengembangan', defaultJenisBukti: JenisBahan.DOKUMEN, wajibFile: true, wajibLink: false, minLampiran: 2 },
] as const;

export async function seedKategoriPekerjaan(prisma: PrismaClient) {
  for (const row of KATEGORI_SEED) {
    const existing = await prisma.kategoriPekerjaan.findFirst({
      where: { kode: row.kode, deletedAt: null },
    });
    if (existing) {
      await prisma.kategoriPekerjaan.update({
        where: { id: existing.id },
        data: {
          nama: row.nama,
          defaultJenisBukti: row.defaultJenisBukti,
          wajibFile: row.wajibFile,
          wajibLink: row.wajibLink,
          minLampiran: row.minLampiran,
        },
      });
    } else {
      await prisma.kategoriPekerjaan.create({
        data: {
          kode: row.kode,
          nama: row.nama,
          defaultJenisBukti: row.defaultJenisBukti,
          wajibFile: row.wajibFile,
          wajibLink: row.wajibLink,
          minLampiran: row.minLampiran,
        },
      });
    }
  }
}
