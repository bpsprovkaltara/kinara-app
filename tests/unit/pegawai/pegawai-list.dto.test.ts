import { describe, expect, it } from "bun:test";
import { toPegawaiListItemDto } from "@/app/api/v1/pegawai/pegawai-list.dto";

describe("toPegawaiListItemDto", () => {
  it("maps compact pegawai rows with relations", () => {
    const dto = toPegawaiListItemDto({
      id: "pegawai-1",
      userId: "user-1",
      unitKerjaId: "unit-1",
      role: "PEGAWAI",
      nip: "199001012026011001",
      nipBps: "123456789",
      namaLengkap: "Pegawai Satu",
      email: "pegawai@example.com",
      nomorHp: null,
      jabatan: "Analis",
      jenisJabatan: "FUNGSIONAL",
      golongan: "III/a",
      eselon: null,
      atasanId: null,
      tanggalMasuk: new Date("2026-01-01T00:00:00.000Z"),
      status: "AKTIF",
      foto: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      unitKerja: { id: "unit-1", name: "Unit Satu", code: "U1" },
      user: {
        id: "user-1",
        email: "pegawai@example.com",
        name: "Pegawai Satu",
        isActive: true,
      },
      atasan: null,
    });

    expect(dto).toMatchObject({
      id: "pegawai-1",
      userId: "user-1",
      unitKerja: { id: "unit-1" },
      user: { isActive: true },
    });
  });
});
