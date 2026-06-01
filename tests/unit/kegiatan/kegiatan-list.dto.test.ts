import { describe, expect, it } from "vitest";
import { toKegiatanListItemDto } from "@/app/api/v1/kegiatan/kegiatan-list.dto";

describe("toKegiatanListItemDto", () => {
  it("maps compact kegiatan rows and exposes activity count", () => {
    const dto = toKegiatanListItemDto({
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
      proyek: {
        id: "proyek-1",
        code: "PRY-01",
        name: "Proyek Satu",
      },
      _count: { aktivitas: 4 },
    });

    expect(dto).toMatchObject({
      id: "kegiatan-1",
      proyek: { id: "proyek-1" },
      rkAnggotaCount: 4,
    });
  });
});
