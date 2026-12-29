/**
 * Seed: UnitKerja Hierarchy
 *
 * Mengisi relasi indukId pada UnitKerja untuk mendukung hierarki
 * BPS Provinsi → BPS Kabupaten/Kota (Kaltara).
 *
 * Seed ini ADDITIVE — tidak menghapus data yang sudah ada.
 * Hanya mengupdate indukId pada unit yang belum terhubung.
 */

import type { PrismaClient } from "@/infrastructure/database/prisma/generated-client";

const DEMO_UNIT_SLUG = "bps-kaltara-demo";

/** Daftar satker Kab/Kota Kaltara untuk demo */
const KABKOTA_UNITS = [
  {
    name: "BPS Kabupaten Bulungan",
    code: "BPS-BULUNGAN",
    kodeBps: "6502",
    jenisSatker: "KABKOTA" as const,
  },
  {
    name: "BPS Kabupaten Malinau",
    code: "BPS-MALINAU",
    kodeBps: "6501",
    jenisSatker: "KABKOTA" as const,
  },
  {
    name: "BPS Kabupaten Nunukan",
    code: "BPS-NUNUKAN",
    kodeBps: "6504",
    jenisSatker: "KABKOTA" as const,
  },
  {
    name: "BPS Kabupaten Tana Tidung",
    code: "BPS-TANATIDUNG",
    kodeBps: "6503",
    jenisSatker: "KABKOTA" as const,
  },
  {
    name: "BPS Kota Tarakan",
    code: "BPS-TARAKAN",
    kodeBps: "6571",
    jenisSatker: "KABKOTA" as const,
  },
] as const;

/**
 * Seed hierarki UnitKerja: set jenisSatker PROVINSI pada Prov dan
 * buat/tautkan unit Kab/Kota ke Prov via indukId.
 */
export async function seedUnitKerjaHierarchy(prisma: PrismaClient) {
  // Pastikan unit Prov sudah ada dan set jenisSatker = PROVINSI
  const prov = await prisma.unitKerja.findFirst({
    where: { slug: DEMO_UNIT_SLUG, deletedAt: null },
  });

  if (!prov) {
    console.log("[seed] Unit Prov tidak ditemukan, lewati seed hierarki UnitKerja");
    return;
  }

  await prisma.unitKerja.update({
    where: { id: prov.id },
    data: { jenisSatker: "PROVINSI" },
  });

  // Buat atau tautkan unit Kab/Kota
  for (const kk of KABKOTA_UNITS) {
    const existing = await prisma.unitKerja.findFirst({
      where: { code: kk.code, deletedAt: null },
    });

    if (existing) {
      // Update indukId dan jenisSatker jika belum terset
      if (!existing.indukId || existing.jenisSatker !== kk.jenisSatker) {
        await prisma.unitKerja.update({
          where: { id: existing.id },
          data: { indukId: prov.id, jenisSatker: kk.jenisSatker },
        });
      }
    } else {
      await prisma.unitKerja.create({
        data: {
          name: kk.name,
          code: kk.code,
          kodeBps: kk.kodeBps,
          jenisSatker: kk.jenisSatker,
          indukId: prov.id,
          timezone: "Asia/Makassar",
        },
      });
    }
  }

  console.log(`[seed] Hierarki UnitKerja: 1 Prov + ${KABKOTA_UNITS.length} Kab/Kota`);
}
