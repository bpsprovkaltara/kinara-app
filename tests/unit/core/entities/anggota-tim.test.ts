/**
 * Unit: entity AnggotaTim — invariant riwayat keanggotaan (ADR 0003).
 * Tanpa DB — murni logika domain immutable.
 */
import { describe, expect, it } from 'bun:test';
import { AnggotaTim, AnggotaTimProps } from "@/core/entities/AnggotaTim";

function buildActive(overrides: Partial<AnggotaTimProps> = {}) {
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

describe("AnggotaTim entity — riwayat periode", () => {
  it("anggota baru punya tanggalMulai, sumber MANUAL, status SESUAI, dan belum berakhir", () => {
    const anggota = buildActive();

    expect(anggota.tanggalMulai).toEqual(new Date("2026-01-01T00:00:00.000Z"));
    expect(anggota.sumber).toBe("MANUAL");
    expect(anggota.status).toBe("SESUAI");
    expect(anggota.tanggalSelesai).toBeUndefined();
    expect(anggota.isDeleted).toBe(false);
  });

  it("end() mengembalikan instance baru dengan tanggalSelesai dan deletedAt terisi bersamaan (tidak memutasi aslinya)", () => {
    const anggota = buildActive();
    const tanggalSelesai = new Date("2026-02-15T00:00:00.000Z");

    const ended = anggota.end(tanggalSelesai);

    expect(ended).not.toBe(anggota);
    expect(ended.tanggalSelesai).toEqual(tanggalSelesai);
    expect(ended.deletedAt).toEqual(tanggalSelesai);
    expect(ended.isDeleted).toBe(true);

    // Instance asli tidak berubah (immutability).
    expect(anggota.tanggalSelesai).toBeUndefined();
    expect(anggota.deletedAt).toBeUndefined();
    expect(anggota.isDeleted).toBe(false);
  });

  it("end() menolak memanggil pada keanggotaan yang sudah berakhir", () => {
    const anggota = buildActive({
      tanggalSelesai: new Date("2026-02-15T00:00:00.000Z"),
      deletedAt: new Date("2026-02-15T00:00:00.000Z"),
    });

    expect(() => anggota.end(new Date("2026-03-01T00:00:00.000Z"))).toThrow(
      "AnggotaTim is already deleted",
    );
  });

  it("menolak membangun entity dengan hanya salah satu dari tanggalSelesai/deletedAt terisi (invariant 'satu dari dua')", () => {
    expect(() =>
      buildActive({ tanggalSelesai: new Date("2026-02-15T00:00:00.000Z"), deletedAt: undefined }),
    ).toThrow();

    expect(() =>
      buildActive({ tanggalSelesai: undefined, deletedAt: new Date("2026-02-15T00:00:00.000Z") }),
    ).toThrow();
  });

  it("menerima keduanya terisi (riwayat yang sudah berakhir) atau keduanya kosong (masih aktif)", () => {
    expect(() =>
      buildActive({
        tanggalSelesai: new Date("2026-02-15T00:00:00.000Z"),
        deletedAt: new Date("2026-02-15T00:00:00.000Z"),
      }),
    ).not.toThrow();

    expect(() => buildActive()).not.toThrow();
  });
});
