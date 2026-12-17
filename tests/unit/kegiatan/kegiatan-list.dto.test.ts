/**
 * Tes: Kegiatan entity toJSON
 * Memverifikasi bahwa entity Kegiatan mempropagasi rkAnggotaCount
 * (dipetakan dari _count.aktivitas di repository) ke output toJSON().
 */
import { describe, expect, it } from 'bun:test';
import { Kegiatan } from "@/core/entities/Kegiatan";

describe("Kegiatan.toJSON — propagasi rkAnggotaCount", () => {
  it("memetakan rkAnggotaCount dan proyek ke output toJSON", () => {
    const kegiatan = new Kegiatan({
      id: "kegiatan-1",
      proyekId: "proyek-1",
      code: "KEG-01",
      name: "Kegiatan Satu",
      description: "Deskripsi",
      lokasi: "Tanjung Selor",
      output: null,
      metode: null,
      catatan: null,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: null,
      sortOrder: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      proyek: { id: "proyek-1", code: "PRY-01", name: "Proyek Satu" },
      // rkAnggotaCount dipetakan dari _count.aktivitas oleh PrismaKegiatanRepository.toDomain
      rkAnggotaCount: 4,
    });

    const json = kegiatan.toJSON();

    expect(json).toMatchObject({
      id: "kegiatan-1",
      proyek: { id: "proyek-1" },
      rkAnggotaCount: 4,
    });
  });
});
