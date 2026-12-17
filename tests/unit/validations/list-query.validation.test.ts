import { describe, expect, it } from 'bun:test';
import { AktivitasListQuerySchema } from "@/shared/validations/aktivitas.validation";
import { BahanListQuerySchema } from "@/shared/validations/bahan.validation";
import { KegiatanListQuerySchema } from "@/shared/validations/kegiatan.validation";
import { pegawaiFilterSchema } from "@/shared/validations/pegawai.validation";
import { PeriodeListQuerySchema } from "@/shared/validations/periode.validation";
import { ProyekListQuerySchema } from "@/shared/validations/proyek.validation";
import { RKAnggotaListQuerySchema } from "@/shared/validations/rk-anggota.validation";
import { RKKetuaListQuerySchema } from "@/shared/validations/rk-ketua.validation";
import { TimListQuerySchema } from "@/shared/validations/tim.validation";
import { UnitKerjaListQuerySchema } from "@/shared/validations/unit-kerja.validation";
import { JabatanListQuerySchema } from "@/shared/validations/jabatan.validation";
import { WilayahListQuerySchema } from "@/shared/validations/wilayah.validation";
import { listSiklusSchema } from "@/shared/validations/siklus-penugasan.validation";

const uuid = "123e4567-e89b-12d3-a456-426614174000";

describe("list query validation", () => {
  it("parses proyek filters with defaults and trimmed search", () => {
    const result = ProyekListQuerySchema.parse({
      rkKetuaId: uuid,
      search: "  kinerja  ",
      status: "BERJALAN",
    });

    expect(result).toEqual({
      rkKetuaId: uuid,
      search: "kinerja",
      status: "BERJALAN",
      page: 1,
      limit: 20,
    });
  });

  it("rejects invalid proyek filters", () => {
    const result = ProyekListQuerySchema.safeParse({
      picId: "not-a-uuid",
      status: "UNKNOWN",
      limit: "101",
    });

    expect(result.success).toBe(false);
  });

  it("parses RK anggota filters with numeric query strings", () => {
    const result = RKAnggotaListQuerySchema.parse({
      proyekId: uuid,
      pegawaiId: uuid,
      search: "  anggota  ",
      status: "DISETUJUI",
      page: "2",
      limit: "50",
    });

    expect(result).toEqual({
      proyekId: uuid,
      pegawaiId: uuid,
      search: "anggota",
      status: "DISETUJUI",
      page: 2,
      limit: 50,
    });
  });

  it("rejects invalid RK anggota filters", () => {
    const result = RKAnggotaListQuerySchema.safeParse({
      proyekId: "not-a-uuid",
      status: "SELESAI",
      page: "0",
    });

    expect(result.success).toBe(false);
  });

  it("parses kegiatan filters with defaults and trimmed search", () => {
    const result = KegiatanListQuerySchema.parse({
      proyekId: uuid,
      timId: uuid,
      search: "  rapat  ",
    });

    expect(result).toEqual({
      proyekId: uuid,
      timId: uuid,
      search: "rapat",
      page: 1,
      limit: 20,
    });
  });

  it("rejects invalid kegiatan filters", () => {
    const result = KegiatanListQuerySchema.safeParse({
      proyekId: "not-a-uuid",
      timId: "not-a-uuid",
      limit: "101",
    });

    expect(result.success).toBe(false);
  });

  it("parses aktivitas filters with enum status and numeric query strings", () => {
    const result = AktivitasListQuerySchema.parse({
      rkAnggotaId: uuid,
      kegiatanId: uuid,
      pegawaiId: uuid,
      status: "IN_PROGRESS",
      search: "  laporan  ",
      page: "2",
      limit: "10",
    });

    expect(result).toEqual({
      rkAnggotaId: uuid,
      kegiatanId: uuid,
      pegawaiId: uuid,
      status: "IN_PROGRESS",
      search: "laporan",
      page: 2,
      limit: 10,
    });
  });

  it("rejects invalid aktivitas filters", () => {
    const result = AktivitasListQuerySchema.safeParse({
      rkAnggotaId: "not-a-uuid",
      pegawaiId: "not-a-uuid",
      status: "SELESAI",
      page: "0",
    });

    expect(result.success).toBe(false);
  });

  it("parses pegawai filters with enum filters and trimmed search", () => {
    const result = pegawaiFilterSchema.parse({
      unitKerjaId: uuid,
      status: "AKTIF",
      jenisJabatan: "FUNGSIONAL",
      search: "  budi  ",
    });

    expect(result).toEqual({
      unitKerjaId: uuid,
      status: "AKTIF",
      jenisJabatan: "FUNGSIONAL",
      search: "budi",
      page: 1,
      limit: 20,
    });
  });

  it("rejects invalid pegawai filters", () => {
    const result = pegawaiFilterSchema.safeParse({
      unitKerjaId: "not-a-uuid",
      status: "BERJALAN",
      jenisJabatan: "LAINNYA",
      limit: "101",
    });

    expect(result.success).toBe(false);
  });

  it("parses supporting list filters with defaults", () => {
    expect(RKKetuaListQuerySchema.parse({ ikuId: uuid, page: "2" })).toEqual({
      ikuId: uuid,
      page: 2,
      limit: 20,
    });
    expect(TimListQuerySchema.parse({ search: "  tim inti  ", isActive: "true" })).toEqual({
      search: "tim inti",
      isActive: true,
      page: 1,
      limit: 20,
    });
    expect(TimListQuerySchema.parse({ ketuaPegawaiId: uuid, limit: "100" })).toEqual({
      ketuaPegawaiId: uuid,
      page: 1,
      limit: 100,
    });
    expect(UnitKerjaListQuerySchema.parse({ limit: "50" })).toEqual({
      page: 1,
      limit: 50,
    });
    expect(BahanListQuerySchema.parse({ tag: "  Pedoman  " })).toEqual({
      tag: "pedoman",
      page: 1,
      limit: 20,
    });
    expect(PeriodeListQuerySchema.parse({ isActive: "true" })).toEqual({
      isActive: true,
      page: 1,
      limit: 20,
    });
    expect(listSiklusSchema.parse({ timIds: `${uuid},${uuid}`, jenis: "MINGGUAN" })).toEqual({
      timIds: [uuid, uuid],
      jenis: "MINGGUAN",
    });
  });

  it("rejects invalid supporting list filters", () => {
    expect(RKKetuaListQuerySchema.safeParse({ timId: "not-a-uuid" }).success).toBe(false);
    expect(TimListQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(TimListQuerySchema.safeParse({ isActive: "yes" }).success).toBe(false);
    expect(TimListQuerySchema.safeParse({ ketuaPegawaiId: "not-a-uuid" }).success).toBe(false);
    expect(UnitKerjaListQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
    expect(BahanListQuerySchema.safeParse({ unitKerjaId: "not-a-uuid" }).success).toBe(false);
    expect(PeriodeListQuerySchema.safeParse({ isActive: "yes" }).success).toBe(false);
    expect(listSiklusSchema.safeParse({ timIds: `${uuid},not-a-uuid` }).success).toBe(false);
  });

  it("parses reference list filters with enum and boolean values", () => {
    expect(JabatanListQuerySchema.parse({ jenisJabatan: "FUNGSIONAL", isActive: "false" })).toEqual({
      jenisJabatan: "FUNGSIONAL",
      isActive: false,
      page: 1,
      limit: 100,
    });
    expect(WilayahListQuerySchema.parse({ jenis: "KABUPATEN", parentId: uuid })).toEqual({
      jenis: "KABUPATEN",
      parentId: uuid,
      page: 1,
      limit: 100,
    });
  });

  it("rejects invalid reference list filters", () => {
    expect(JabatanListQuerySchema.safeParse({ jenisJabatan: "LAINNYA" }).success).toBe(false);
    expect(WilayahListQuerySchema.safeParse({ jenis: "DESA" }).success).toBe(false);
    expect(WilayahListQuerySchema.safeParse({ parentId: "not-a-uuid" }).success).toBe(false);
  });
});
