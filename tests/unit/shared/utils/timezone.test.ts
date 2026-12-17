/**
 * Unit: util zona waktu unit kerja (todayInTimezone).
 * Tanpa DB — murni fungsi tanggal lintas zona IANA.
 */
import { describe, expect, it } from 'bun:test';
import { DEFAULT_UNIT_KERJA_TIMEZONE, todayInTimezone } from "@/shared/utils/timezone";

describe("todayInTimezone", () => {
  it("mengembalikan tanggal yang sama dengan UTC saat waktu UTC siang hari", () => {
    // 2026-03-10T12:00:00Z: masih 2026-03-10 di WITA (+8) maupun WIB (+7).
    const now = new Date("2026-03-10T12:00:00.000Z");
    expect(todayInTimezone("Asia/Makassar", now)).toEqual(new Date("2026-03-10T00:00:00.000Z"));
    expect(todayInTimezone("Asia/Jakarta", now)).toEqual(new Date("2026-03-10T00:00:00.000Z"));
  });

  it("melompat ke hari berikutnya di WITA sebelum UTC berganti hari (lewat tengah malam lokal)", () => {
    // 2026-03-10T16:30:00Z = 2026-03-11T00:30 WITA (UTC+8), tapi masih
    // 2026-03-10T23:30 WIB (UTC+7) — membuktikan zona waktu benar-benar dipakai.
    const now = new Date("2026-03-10T16:30:00.000Z");
    expect(todayInTimezone("Asia/Makassar", now)).toEqual(new Date("2026-03-11T00:00:00.000Z"));
    expect(todayInTimezone("Asia/Jakarta", now)).toEqual(new Date("2026-03-10T00:00:00.000Z"));
  });

  it("belum lewat tengah malam WITA saat UTC masih di hari sebelumnya", () => {
    // 2026-03-10T10:00:00Z = 2026-03-10T18:00 WITA — masih hari yang sama.
    const now = new Date("2026-03-10T10:00:00.000Z");
    expect(todayInTimezone("Asia/Makassar", now)).toEqual(new Date("2026-03-10T00:00:00.000Z"));
  });

  it("tanpa argumen now memakai Date.now() (sanity: tidak melempar)", () => {
    expect(() => todayInTimezone(DEFAULT_UNIT_KERJA_TIMEZONE)).not.toThrow();
  });

  it("melempar untuk zona waktu IANA yang tidak valid", () => {
    expect(() => todayInTimezone("Not/AZone", new Date())).toThrow();
  });

  it("DEFAULT_UNIT_KERJA_TIMEZONE adalah Asia/Makassar (WITA, zona Kaltara)", () => {
    expect(DEFAULT_UNIT_KERJA_TIMEZONE).toBe("Asia/Makassar");
  });
});
