import type { PrismaClient } from "@/infrastructure/database/prisma/generated-client";
import { JenisWilayah } from "@/infrastructure/database/prisma/generated-client";

const WILAYAH_KALTARA = [
  { kodeBps: "6500", nama: "Kalimantan Utara", jenis: JenisWilayah.PROVINSI, parentKode: null },
  { kodeBps: "6501", nama: "Malinau", jenis: JenisWilayah.KABUPATEN, parentKode: "6500" },
  { kodeBps: "6502", nama: "Bulungan", jenis: JenisWilayah.KABUPATEN, parentKode: "6500" },
  { kodeBps: "6503", nama: "Tana Tidung", jenis: JenisWilayah.KABUPATEN, parentKode: "6500" },
  { kodeBps: "6504", nama: "Nunukan", jenis: JenisWilayah.KABUPATEN, parentKode: "6500" },
  { kodeBps: "6571", nama: "Tarakan", jenis: JenisWilayah.KOTA, parentKode: "6500" },
] as const;

export async function seedWilayahKaltara(prisma: PrismaClient) {
  const byKode = new Map<string, string>();

  for (const row of WILAYAH_KALTARA) {
    const parentId = row.parentKode ? byKode.get(row.parentKode) : null;
    const wilayah = await prisma.wilayah.upsert({
      where: { kodeBps: row.kodeBps },
      update: { nama: row.nama, jenis: row.jenis, parentId },
      create: {
        kodeBps: row.kodeBps,
        kipappWilayahId: row.kodeBps === "6500" ? "6500_11" : undefined,
        nama: row.nama,
        jenis: row.jenis,
        parentId,
      },
    });
    byKode.set(row.kodeBps, wilayah.id);
  }

  return byKode.get("6500");
}
