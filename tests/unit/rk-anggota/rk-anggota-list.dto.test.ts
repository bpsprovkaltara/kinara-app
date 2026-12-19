import { describe, expect, it } from "bun:test";
import { toRKAnggotaListItemDto } from "@/app/api/v1/rk-anggota/rk-anggota-list.dto";

describe("toRKAnggotaListItemDto", () => {
  it("maps compact RK anggota rows with active members", () => {
    const dto = toRKAnggotaListItemDto({
      id: "rka-1",
      proyekId: "proyek-1",
      code: "RKA-01",
      name: "RK Anggota",
      description: null,
      status: "DRAFT",
      sortOrder: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      anggota: [
        {
          id: "anggota-1",
          pegawaiId: "pegawai-1",
          pegawai: {
            id: "pegawai-1",
            namaLengkap: "Pegawai Satu",
            nip: "19900101",
            jabatan: "Analis",
          },
        },
      ],
    });

    expect(dto).toMatchObject({
      id: "rka-1",
      proyekId: "proyek-1",
      anggota: [
        {
          id: "anggota-1",
          pegawaiId: "pegawai-1",
          pegawai: { namaLengkap: "Pegawai Satu" },
        },
      ],
    });
  });
});
