import { describe, expect, it } from 'bun:test';
import { toProyekListItemDto } from "@/app/api/v1/proyek/proyek-list.dto";

describe("toProyekListItemDto", () => {
  it("maps compact proyek rows and selects the primary PIC", () => {
    const dto = toProyekListItemDto({
      id: "proyek-1",
      rkKetuaId: "rk-ketua-1",
      code: "PRY-01",
      name: "Proyek Satu",
      description: "Deskripsi",
      status: "BERJALAN",
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: null,
      sortOrder: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      rkKetua: {
        id: "rk-ketua-1",
        code: "RKK-01",
        name: "RK Ketua",
        tim: { id: "tim-1", name: "Tim Satu" },
      },
      pics: [
        {
          isPrimary: true,
          pegawaiId: "pegawai-1",
          pegawai: {
            id: "pegawai-1",
            namaLengkap: "Pegawai Satu",
            jabatan: "Analis",
          },
        },
      ],
      _count: { rkAnggota: 2 },
    });

    expect(dto).toMatchObject({
      id: "proyek-1",
      picId: "pegawai-1",
      pic: { id: "pegawai-1", namaLengkap: "Pegawai Satu" },
      rkKetua: { id: "rk-ketua-1", tim: { id: "tim-1" } },
      _count: { rkAnggota: 2 },
    });
  });
});
