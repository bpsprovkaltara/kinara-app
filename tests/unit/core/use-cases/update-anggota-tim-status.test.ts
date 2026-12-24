/**
 * Unit: UpdateAnggotaTimStatusUseCase (issue #54) — Result contract murni
 * domain, tanpa DB. Otorisasi (self/ketua/Kepala/Bagian Umum) diuji di tier
 * integration (route), use case ini hanya menjaga invariant: baris harus ada
 * (belum-berakhir dijaga repository, lihat tes integrasi).
 */
import { describe, expect, it } from "bun:test";
import { UpdateAnggotaTimStatusUseCase } from "@/core/use-cases/tim/UpdateAnggotaTimStatus";
import { AnggotaTim } from "@/core/entities/AnggotaTim";
import { ConflictError } from "@/core/errors/domain-error";
import { assertErr, assertOk } from "../../../utils/result-assertions";

function buildAnggota(overrides: Partial<ConstructorParameters<typeof AnggotaTim>[0]> = {}) {
  return new AnggotaTim({
    id: "anggota-1",
    timId: "tim-1",
    pegawaiId: "peg-1",
    isKetua: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    tanggalMulai: new Date("2026-01-01T00:00:00.000Z"),
    sumber: "MANUAL",
    status: "SESUAI",
    ...overrides,
  });
}

describe("UpdateAnggotaTimStatusUseCase", () => {
  it("mengubah status dan catatan saat baris aktif ditemukan", async () => {
    const updated = buildAnggota({ status: "TIDAK_AKTIF", catatan: "Cuti besar" });
    const repo = {
      findByIdIncludingDeleted: async () => buildAnggota(),
      updateStatus: async () => updated,
    } as any;

    const useCase = new UpdateAnggotaTimStatusUseCase(repo);
    const result = await useCase.execute({
      id: "anggota-1",
      status: "TIDAK_AKTIF",
      catatan: "Cuti besar",
      statusDiubahOlehId: "peg-2",
      actorUserId: "user-2",
    });

    assertOk(result);
    expect(result.value.anggotaTim.status).toBe("TIDAK_AKTIF");
    expect(result.value.anggotaTim.catatan).toBe("Cuti besar");
  });

  it("mengembalikan NOT_FOUND bila baris tidak ada", async () => {
    const repo = {
      findByIdIncludingDeleted: async () => null,
      updateStatus: async () => {
        throw new Error("updateStatus tidak boleh dipanggil saat baris tidak ditemukan");
      },
    } as any;

    const useCase = new UpdateAnggotaTimStatusUseCase(repo);
    const result = await useCase.execute({
      id: "anggota-tidak-ada",
      status: "TIDAK_AKTIF",
      statusDiubahOlehId: "peg-2",
      actorUserId: "user-2",
    });

    assertErr(result);
    expect(result.error.code).toBe("NOT_FOUND");
  });

  it("meneruskan ConflictError repository untuk keanggotaan yang sudah berakhir (dijaga repository sesudah kunci tim, issue #58)", async () => {
    const ended = buildAnggota({
      tanggalSelesai: new Date("2026-02-01T00:00:00.000Z"),
      deletedAt: new Date("2026-02-01T00:00:00.000Z"),
    });
    let updateStatusCalled = false;
    const repo = {
      findByIdIncludingDeleted: async () => ended,
      updateStatus: async () => {
        updateStatusCalled = true;
        throw new ConflictError("Keanggotaan sudah berakhir, status tidak dapat diubah");
      },
    } as any;

    const useCase = new UpdateAnggotaTimStatusUseCase(repo);
    const result = await useCase.execute({
      id: "anggota-1",
      status: "TIDAK_AKTIF",
      statusDiubahOlehId: "peg-2",
      actorUserId: "user-2",
    });

    assertErr(result);
    expect(result.error.code).toBe("CONFLICT");
    // Use case TIDAK memutus lebih dulu: tim terhapus harus menang (404) atas keanggotaan berakhir (409).
    expect(updateStatusCalled).toBe(true);
  });

  it("membungkus exception repository sebagai APPLICATION_ERROR", async () => {
    const repo = {
      findByIdIncludingDeleted: async () => buildAnggota(),
      updateStatus: async () => {
        throw new Error("DB down");
      },
    } as any;

    const useCase = new UpdateAnggotaTimStatusUseCase(repo);
    const result = await useCase.execute({
      id: "anggota-1",
      status: "TIDAK_AKTIF",
      statusDiubahOlehId: "peg-2",
      actorUserId: "user-2",
    });

    assertErr(result);
    expect(result.error.message).toContain("DB down");
  });
});
