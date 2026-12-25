import { describe, expect, it } from "bun:test";
import { buildDelegasiAktivitasTasks } from "@/presentation/components/task/delegasi-aktivitas-payload";

describe("buildDelegasiAktivitasTasks", () => {
  it("builds RK-based delegation payload without pegawai target", () => {
    const tasks = buildDelegasiAktivitasTasks({
      targetMode: "rk",
      rkAnggotaId: "rk-1",
      pegawaiId: "pegawai-1",
      kegiatanId: "kegiatan-1",
      siklusId: "siklus-1",
      rows: [
        {
          name: "  Susun bahan rapat  ",
          output: "LAPORAN",
          dueDate: new Date("2026-06-10T08:00:00.000Z"),
          kategoriPekerjaanId: "kategori-1",
          jumlahTarget: "",
          satuanTarget: "",
        },
      ],
    });

    expect(tasks).toEqual([
      {
        rkAnggotaId: "rk-1",
        kegiatanId: "kegiatan-1",
        siklusId: "siklus-1",
        kategoriPekerjaanId: "kategori-1",
        name: "Susun bahan rapat",
        output: "LAPORAN",
        dueDate: "2026-06-10",
        jumlahTarget: undefined,
        satuanTarget: undefined,
      },
    ]);
  });

  it("builds RK-based delegation payload with target fields", () => {
    const tasks = buildDelegasiAktivitasTasks({
      targetMode: "rk",
      rkAnggotaId: "rk-1",
      pegawaiId: "pegawai-1",
      kegiatanId: "kegiatan-1",
      siklusId: "siklus-1",
      rows: [
        {
          name: "Buat laporan bulanan",
          output: "LAPORAN",
          dueDate: new Date("2026-06-30T08:00:00.000Z"),
          kategoriPekerjaanId: "kategori-1",
          jumlahTarget: "3",
          satuanTarget: "LAPORAN",
        },
      ],
    });

    expect(tasks).toEqual([
      {
        rkAnggotaId: "rk-1",
        kegiatanId: "kegiatan-1",
        siklusId: "siklus-1",
        kategoriPekerjaanId: "kategori-1",
        name: "Buat laporan bulanan",
        output: "LAPORAN",
        dueDate: "2026-06-30",
        jumlahTarget: 3,
        satuanTarget: "LAPORAN",
      },
    ]);
  });

  it("builds kegiatan-based delegation payload with pegawai target", () => {
    const tasks = buildDelegasiAktivitasTasks({
      targetMode: "kegiatan",
      pegawaiId: "pegawai-1",
      kegiatanId: "kegiatan-1",
      rows: [
        {
          name: "Verifikasi lapangan",
          output: "",
          dueDate: undefined,
          kategoriPekerjaanId: "",
          jumlahTarget: "",
          satuanTarget: "",
        },
      ],
    });

    expect(tasks).toEqual([
      {
        pegawaiId: "pegawai-1",
        kegiatanId: "kegiatan-1",
        siklusId: undefined,
        kategoriPekerjaanId: undefined,
        name: "Verifikasi lapangan",
        output: undefined,
        dueDate: undefined,
        jumlahTarget: undefined,
        satuanTarget: undefined,
      },
    ]);
  });

  it("ignores blank task rows", () => {
    const tasks = buildDelegasiAktivitasTasks({
      targetMode: "kegiatan",
      pegawaiId: "pegawai-1",
      kegiatanId: "kegiatan-1",
      rows: [
        {
          name: "   ",
          output: "LAPORAN",
          dueDate: undefined,
          kategoriPekerjaanId: "kategori-1",
          jumlahTarget: "",
          satuanTarget: "",
        },
      ],
    });

    expect(tasks).toEqual([]);
  });

  it("tenggat memakai tanggal lokal dari DatePicker, bukan tanggal UTC", () => {
    // Tengah malam lokal 26 Des (di WITA = 25 Des 16.00 UTC)
    const [task] = buildDelegasiAktivitasTasks({
      targetMode: "kegiatan",
      rows: [
        { name: "Rekap", output: "", dueDate: new Date(2026, 11, 26), kategoriPekerjaanId: "", jumlahTarget: "", satuanTarget: "" },
      ],
      pegawaiId: "p1",
      kegiatanId: "k1",
    });
    expect(task.dueDate).toBe("2026-12-26");
  });
});
