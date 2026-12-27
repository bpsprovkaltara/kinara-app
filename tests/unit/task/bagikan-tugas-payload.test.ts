import { describe, expect, it } from "bun:test";
import {
  buildBagikanTugasTasks,
  defaultTenggat,
  emptyBagikanTugasRow,
  hariTenggatMinggu,
  rekanRk,
  rkMilik,
  rowHasDetail,
} from "@/presentation/components/task/bagikan-tugas-payload";

const row = (patch: Partial<ReturnType<typeof emptyBagikanTugasRow>>) => ({ ...emptyBagikanTugasRow(), ...patch });

describe("buildBagikanTugasTasks", () => {
  it("setiap anggota mendapat setiap tugas bernama, dengan target pegawai + kegiatan", () => {
    const tasks = buildBagikanTugasTasks({
      pegawaiIds: ["p1", "p2"],
      kegiatanId: "k1",
      siklusId: "s1",
      rows: [row({ name: " Rekap " }), row({ name: "" }), row({ name: "Entri", dueDate: "2026-12-23" })],
      defaultDueDate: "2026-12-25",
    });
    expect(tasks).toHaveLength(4);
    expect(tasks[0]).toEqual({
      pegawaiId: "p1",
      kegiatanId: "k1",
      siklusId: "s1",
      name: "Rekap",
      dueDate: "2026-12-25",
      output: undefined,
      kategoriPekerjaanId: undefined,
      jumlahTarget: undefined,
      satuanTarget: undefined,
    });
    expect(tasks[1]).toMatchObject({ pegawaiId: "p1", name: "Entri", dueDate: "2026-12-23" });
    expect(tasks[3]).toMatchObject({ pegawaiId: "p2", name: "Entri" });
    // Tidak pernah memakai RK Anggota: server yang menentukan
    expect(tasks.every((t) => t.rkAnggotaId === undefined)).toBe(true);
  });

  it("tanpa tenggat (null) tidak memakai tenggat bawaan", () => {
    const [task] = buildBagikanTugasTasks({
      pegawaiIds: ["p1"],
      kegiatanId: "k1",
      rows: [row({ name: "Rapat", dueDate: null })],
      defaultDueDate: "2026-12-25",
    });
    expect(task.dueDate).toBeUndefined();
  });

  it("detail lain ikut terkirim dan angka target dikonversi", () => {
    const r = row({ name: "Lapor", output: "LAPORAN", kategoriPekerjaanId: "kat", jumlahTarget: "2", satuanTarget: "DOKUMEN" });
    expect(rowHasDetail(r)).toBe(true);
    const [task] = buildBagikanTugasTasks({ pegawaiIds: ["p1"], kegiatanId: "k1", rows: [r] });
    expect(task).toMatchObject({ output: "LAPORAN", kategoriPekerjaanId: "kat", jumlahTarget: 2, satuanTarget: "DOKUMEN" });
  });
});

describe("hariTenggatMinggu dan defaultTenggat", () => {
  const minggu20Des = new Date("2026-12-20T00:00:00Z");

  it("Senin–Sabtu dengan label pendek dan tanda hari lewat", () => {
    const days = hariTenggatMinggu(minggu20Des, new Date("2026-12-23T00:00:00Z"));
    expect(days.map((d) => d.iso)).toEqual([
      "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26",
    ]);
    expect(days[4].label).toBe("Jum 25");
    expect(days.map((d) => d.past)).toEqual([true, true, false, false, false, false]);
  });

  it("bawaan Jumat; bila Jumat lewat, hari terakhir yang belum lewat; bila semua lewat, null", () => {
    expect(defaultTenggat(hariTenggatMinggu(minggu20Des, new Date("2026-12-21T00:00:00Z")))).toBe("2026-12-25");
    expect(defaultTenggat(hariTenggatMinggu(minggu20Des, new Date("2026-12-26T00:00:00Z")))).toBe("2026-12-26");
    expect(defaultTenggat(hariTenggatMinggu(minggu20Des, new Date("2026-12-27T00:00:00Z")))).toBeNull();
  });
});

describe("pilihan RK Anggota", () => {
  const rkList = [
    { id: "rk-bersama", name: "Koordinasi", anggota: [{ pegawaiId: "p1", namaLengkap: "Maya" }, { pegawaiId: "p2", namaLengkap: "Fajar" }] },
    { id: "rk-sendiri", name: "Pengolahan", anggota: [{ pegawaiId: "p1", namaLengkap: "Maya" }] },
    { id: "rk-lain", name: "Diseminasi", anggota: [{ pegawaiId: "p3", namaLengkap: "Budi" }] },
  ];

  it("RK milik pegawai, yang hanya berisi dirinya didahulukan", () => {
    expect(rkMilik("p1", rkList).map((rk) => rk.id)).toEqual(["rk-sendiri", "rk-bersama"]);
    expect(rkMilik("p2", rkList).map((rk) => rk.id)).toEqual(["rk-bersama"]);
    expect(rkMilik("p9", rkList)).toEqual([]);
  });

  it("rekan RK tanpa pegawai itu sendiri", () => {
    expect(rekanRk("p1", rkList[0])).toEqual(["Fajar"]);
    expect(rekanRk("p1", rkList[1])).toEqual([]);
  });

  it("RK pilihan ketua ikut terkirim hanya untuk anggota yang dipilihkan", () => {
    const tasks = buildBagikanTugasTasks({
      pegawaiIds: ["p1", "p2"],
      rkByPegawai: { p1: "rk-sendiri" },
      kegiatanId: "k1",
      rows: [row({ name: "Rekap" })],
    });
    expect(tasks[0]).toMatchObject({ rkAnggotaId: "rk-sendiri", pegawaiId: "p1" });
    expect(tasks[1].rkAnggotaId).toBeUndefined();
    expect(tasks[1].pegawaiId).toBe("p2");
  });
});
