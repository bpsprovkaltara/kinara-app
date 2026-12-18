import { describe, expect, it } from "bun:test";
import { toAktivitasListItemDto } from "@/app/api/v1/aktivitas/aktivitas-list.dto";

describe("toAktivitasListItemDto", () => {
  it("maps a compact Prisma aktivitas row to the task list DTO", () => {
    const dto = toAktivitasListItemDto({
      id: "aktivitas-1",
      rkAnggotaId: "rka-1",
      pegawaiId: null,
      statusTautan: "TERTAUT",
      kegiatanId: "kegiatan-1",
      siklusId: null,
      kategoriPekerjaanId: "kategori-1",
      code: "AKT-01",
      name: "Susun laporan",
      description: "Deskripsi",
      status: "IN_PROGRESS",
      origin: "TOP_DOWN",
      approvalStatus: null,
      tipePeriode: "PERIODIK",
      jenisAktivitas: "UTAMA",
      jumlahTarget: { toString: () => "3.5" },
      satuanTarget: "DOKUMEN",
      buktiUrl: null,
      buktiFilePath: null,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      dueDate: new Date("2026-01-10T00:00:00.000Z"),
      completedAt: null,
      sortOrder: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      rkAnggota: {
        id: "rka-1",
        code: "RKA-01",
        name: "RK Anggota",
        proyekId: "proyek-1",
        anggota: [
          {
            pegawaiId: "pegawai-1",
            pegawai: {
              id: "pegawai-1",
              namaLengkap: "Pegawai Satu",
              nip: "19900101",
            },
          },
        ],
      },
      kegiatan: {
        id: "kegiatan-1",
        code: "KEG-01",
        name: "Kegiatan",
        proyekId: "proyek-1",
      },
    });

    expect(dto).toMatchObject({
      id: "aktivitas-1",
      statusTautan: "TERTAUT",
      jumlahTarget: 3.5,
      rkAnggota: {
        rkAnggotaId: "rka-1",
        rkAnggota: {
          id: "rka-1",
          anggota: [{ pegawaiId: "pegawai-1" }],
        },
      },
      kegiatan: {
        id: "kegiatan-1",
      },
    });
  });

  it("maps an unlinked aktivitas with null rkAnggota and tim", () => {
    const dto = toAktivitasListItemDto({
      id: "aktivitas-2",
      rkAnggotaId: null,
      pegawaiId: "pegawai-1",
      statusTautan: "BELUM_TERTAUT",
      kegiatanId: null,
      siklusId: null,
      kategoriPekerjaanId: null,
      code: "CTT-0001",
      name: "Catatan",
      description: null,
      status: "TODO",
      origin: "BOTTOM_UP",
      approvalStatus: null,
      tipePeriode: "PERIODIK",
      output: null,
      jumlahTarget: null,
      satuanTarget: null,
      buktiUrl: null,
      buktiFilePath: null,
      startDate: null,
      dueDate: null,
      completedAt: null,
      rentangNilai: null,
      dinilaiById: null,
      dinilaiAt: null,
      sortOrder: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      rkAnggota: null,
      kegiatan: null,
    });

    expect(dto).toMatchObject({
      rkAnggotaId: null,
      pegawaiId: "pegawai-1",
      statusTautan: "BELUM_TERTAUT",
      rkAnggota: null,
      tim: null,
    });
  });
});
