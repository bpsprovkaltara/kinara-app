"use client";

/**
 * Modul: Komponen: delegasi-aktivitas-sheet.tsx
 * Tanggung jawab: Form sheet untuk mendelegasikan banyak aktivitas sekaligus
 *   dari ketua tim ke anggota yang dipilih, terikat pada siklus mingguan/bulanan.
 *
 * Catatan desain:
 *   - CRUD siklus (buat/rilis/tutup) dilakukan di halaman Delegasi Tugas, bukan di sini.
 *   - Form ini hanya memilih siklus yang sudah ada; jika belum ada, arahkan ke halaman utama.
 */

import { useState, useMemo, useEffect, useRef } from "react";
import {
  AlertCircle,
  BookOpen,
  Plus,
  Trash2,
  Loader2,
  Calendar,
  Zap,
  FileText,
  ClipboardList,
} from "lucide-react";
import { FormSheet } from "@/presentation/components/shared/form-sheet";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { Combobox, type ComboboxOption } from "@/presentation/components/registry-ui/combobox";
import { DatePicker } from "@/presentation/components/registry-ui/date-picker";
import { useBulkCreateAktivitas } from "@/presentation/hooks/use-aktivitas";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { useKegiatanList } from "@/presentation/hooks/use-kegiatan";
import { useKategoriPekerjaan } from "@/presentation/hooks/use-kategori-pekerjaan";
import {
  useSiklusPenugasan,
  type SiklusPenugasanDTO,
} from "@/presentation/hooks/use-siklus-penugasan";
import { useKegiatanBahanList } from "@/presentation/hooks/use-bahan";
import { getWeekBounds, isCrossMonth } from "@/shared/utils/siklus-dates";
import {
  buildDelegasiAktivitasTasks,
  type DelegasiTargetMode,
  type DelegasiTugasRowInput,
} from "./delegasi-aktivitas-payload";

/** Tipe baris tugas yang sedang disusun di form sebelum submit. */
type TugasRow = DelegasiTugasRowInput;

const JENIS_OPTIONS = [
  { value: "LAPORAN", label: "Laporan" },
  { value: "PRESENTASI", label: "Presentasi" },
  { value: "RAPAT_KOORDINASI", label: "Rapat / Koordinasi" },
  { value: "DOKUMEN_ADMINISTRASI", label: "Dokumen / Administrasi" },
  { value: "PENGAWASAN_LAPANGAN", label: "Pengawasan Lapangan" },
];

const SIKLUS_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  DIRILIS: "Dirilis",
  BERJALAN: "Berjalan",
  DITUTUP: "Ditutup",
};

const SIKLUS_STATUS_CLASS: Record<string, string> = {
  DRAFT: "bg-muted text-content-secondary",
  DIRILIS: "bg-info/15 text-info",
  BERJALAN: "bg-success/15 text-success",
  DITUTUP: "bg-muted text-content-secondary",
};

function rowDefault(): TugasRow {
  return { name: "", output: "", dueDate: undefined, kategoriPekerjaanId: "", jumlahTarget: "", satuanTarget: "" };
}

/**
 * Hitung label "Minggu ke-N (D Mon – D Mon)" dari startDate siklus.
 * Minggu ke-N dihitung dari awal bulan startDate.
 * Jika siklus lintas bulan (mis. 29 Jun – 5 Jul), nama bulan ditampilkan
 * pada kedua tanggal dan label diberi sufiks "⚠ Lintas bulan".
 */
function weekLabel(siklus: SiklusPenugasanDTO): string {
  const start = new Date(siklus.startDate);
  const end = new Date(siklus.endDate);
  const firstOfMonth = new Date(start.getFullYear(), start.getMonth(), 1);
  const firstWeekStart = getWeekBounds(firstOfMonth).start;
  const weekNum =
    Math.floor((start.getTime() - firstWeekStart.getTime()) / (7 * 24 * 60 * 60 * 1000)) + 1;

  const fmt = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  const base = `Minggu ke-${weekNum} (${fmt(start)} – ${fmt(end)})`;
  return isCrossMonth(start, end) ? `${base} ⚠ Lintas bulan` : base;
}

interface DelegasiAktivitasSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timId: string;
  pegawai: { id: string; namaLengkap: string };
  periodeId: string;
}

/**
 * Komponen: DelegasiAktivitasSheet.
 * Sheet form untuk ketua tim membuat banyak aktivitas sekaligus ke anggota.
 * Alur: pilih mode → pilih siklus (hanya baca; buat siklus di halaman Delegasi Tugas)
 *       → pilih target RK/kegiatan → daftar tugas → delegasikan.
 */
export function DelegasiAktivitasSheet({
  open,
  onOpenChange,
  timId,
  pegawai,
}: DelegasiAktivitasSheetProps) {
  // --- State form utama ---
  const [mode, setMode] = useState<"siklus" | "langsung">("siklus");
  const [targetMode, setTargetMode] = useState<DelegasiTargetMode>("rk");
  const [jenisPeriode, setJenisPeriode] = useState<"MINGGUAN" | "BULANAN">("MINGGUAN");
  const [selectedSiklusId, setSelectedSiklusId] = useState("");
  const [rkAnggotaId, setRkAnggotaId] = useState("");
  const [kegiatanId, setKegiatanId] = useState("");
  const [rows, setRows] = useState<TugasRow[]>([rowDefault()]);

  // --- Data siklus bulan berjalan ---
  const now = useMemo(() => new Date(), []);
  const { data: siklusRes, isLoading: siklusLoading } = useSiklusPenugasan(timId, jenisPeriode);

  // Filter siklus bulan berjalan (untuk MINGGUAN): siklus yang startDate di bulan ini
  const siklusBulanIni = useMemo(() => {
    const list = siklusRes?.data ?? [];
    if (jenisPeriode !== "MINGGUAN") return list;
    return list.filter((s) => {
      const start = new Date(s.startDate);
      return start.getMonth() === now.getMonth() && start.getFullYear() === now.getFullYear();
    });
  }, [siklusRes?.data, jenisPeriode, now]);

  // Siklus aktif untuk BULANAN, atau siklus yang dipilih user untuk MINGGUAN
  const activeSiklus = useMemo(() => {
    const list = siklusRes?.data ?? [];
    if (jenisPeriode === "BULANAN") {
      return (
        list.find((s) => s.status === "DIRILIS" || s.status === "BERJALAN") ??
        list.find((s) => s.status === "DRAFT")
      );
    }
    if (selectedSiklusId) return list.find((s) => s.id === selectedSiklusId) ?? null;
    return (
      list.find((s) => s.status === "DIRILIS" || s.status === "BERJALAN") ??
      list.find((s) => s.status === "DRAFT")
    );
  }, [siklusRes?.data, jenisPeriode, selectedSiklusId]);

  // Pilih default siklus otomatis saat data pertama kali dimuat
  useEffect(() => {
    if (activeSiklus && !selectedSiklusId) {
      setSelectedSiklusId(activeSiklus.id);
    }
  }, [activeSiklus, selectedSiklusId]);

  // --- Data RK Anggota milik pegawai tujuan ---
  const { data: rkRes } = useRKAnggotaList(
    { pegawaiId: pegawai.id, timId },
    { enabled: targetMode === "rk" },
  );
  const rkOptions: ComboboxOption[] = useMemo(
    () =>
      (rkRes?.data ?? []).map((rk) => ({
        value: rk.id,
        label: `${rk.code} — ${rk.name}`,
      })),
    [rkRes?.data],
  );

  const selectedRk = useMemo(
    () => (rkRes?.data ?? []).find((r) => r.id === rkAnggotaId),
    [rkRes?.data, rkAnggotaId],
  );
  const proyekId = selectedRk?.proyekId ?? "";

  // --- Data Kegiatan ---
  const { data: rkKegiatanRes } = useKegiatanList(
    { proyekId },
    { enabled: targetMode === "rk" && !!proyekId },
  );
  const { data: timKegiatanRes } = useKegiatanList(
    { timId, limit: 100 },
    { enabled: targetMode === "kegiatan" },
  );
  const kegiatanList = targetMode === "kegiatan" ? timKegiatanRes?.data : rkKegiatanRes?.data;
  const kegiatanOptions: ComboboxOption[] = useMemo(
    () =>
      targetMode === "kegiatan" || proyekId
        ? (kegiatanList ?? []).map((k) => ({
            value: k.id,
            label: `${k.code} — ${k.name}`,
          }))
        : [],
    [kegiatanList, proyekId, targetMode],
  );

  // Hint jumlah bahan kegiatan yang dipilih
  const { data: bahanRes } = useKegiatanBahanList(kegiatanId);
  const jumlahBahan = bahanRes?.data?.length ?? 0;

  // --- Data Kategori Pekerjaan ---
  const { data: kategoriList } = useKategoriPekerjaan();

  // --- Manajemen baris tugas ---
  function updateRow(index: number, patch: Partial<TugasRow>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((prev) => [...prev, rowDefault()]);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  function handleTargetModeChange(nextMode: DelegasiTargetMode) {
    setTargetMode(nextMode);
    setRkAnggotaId("");
    setKegiatanId("");
  }

  // --- Submit ---
  const bulkCreate = useBulkCreateAktivitas();
  const [submitError, setSubmitError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (submitError && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [submitError]);

  async function handleSubmit() {
    setSubmitError("");

    const validRows = rows.filter((r) => r.name.trim().length > 0);
    if (validRows.length === 0) {
      setSubmitError("Minimal satu tugas harus memiliki nama.");
      return;
    }
    if (targetMode === "rk" && !rkAnggotaId) {
      setSubmitError("Pilih RK Anggota terlebih dahulu.");
      return;
    }
    if (targetMode === "kegiatan" && !kegiatanId) {
      setSubmitError("Pilih kegiatan terlebih dahulu.");
      return;
    }

    // Gunakan siklus yang dipilih user (MINGGUAN) atau siklus aktif (BULANAN/langsung)
    const effectiveSiklusId =
      mode === "siklus"
        ? (jenisPeriode === "MINGGUAN" ? selectedSiklusId : activeSiklus?.id) ?? undefined
        : undefined;

    const tasks = buildDelegasiAktivitasTasks({
      targetMode,
      rows: validRows,
      rkAnggotaId,
      pegawaiId: pegawai.id,
      kegiatanId: kegiatanId || undefined,
      siklusId: effectiveSiklusId,
    });

    try {
      await bulkCreate.mutateAsync(tasks);
      resetForm();
      onOpenChange(false);
    } catch (err) {
      console.error("[delegasi] bulk create failed:", err);
      const message =
        err instanceof Error ? err.message : "Gagal membuat tugas. Silakan coba lagi.";
      setSubmitError(message);
    }
  }

  function resetForm() {
    setMode("siklus");
    setTargetMode("rk");
    setJenisPeriode("MINGGUAN");
    setSelectedSiklusId("");
    setRkAnggotaId("");
    setKegiatanId("");
    setRows([rowDefault()]);
    setSubmitError("");
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
      title={`Delegasi Tugas — ${pegawai.namaLengkap}`}
      description="Buat satu atau beberapa tugas untuk anggota ini, terikat pada siklus periodik."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={handleSubmit} disabled={bulkCreate.isPending}>
            {bulkCreate.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Delegasikan Tugas
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* 0. Toggle mode */}
        <div className="space-y-2">
          <Label>Mode Penugasan</Label>
          <div className="flex rounded-md overflow-hidden border border-border w-fit">
            <Button
              type="button"
              size="sm"
              variant={mode === "siklus" ? "default" : "outline"}
              className="rounded-none border-0 gap-1.5"
              onClick={() => setMode("siklus")}
            >
              <Calendar className="h-3.5 w-3.5" />
              Dalam siklus
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "langsung" ? "default" : "outline"}
              className="rounded-none border-0 border-l border-border gap-1.5"
              onClick={() => setMode("langsung")}
            >
              <Zap className="h-3.5 w-3.5" />
              Penugasan langsung
            </Button>
          </div>
        </div>

        {/* 1 & 2. Jenis periode + pilih siklus — disembunyikan di mode langsung */}
        {mode === "siklus" && (
          <>
            {/* 1. Pilih jenis periode */}
            <div className="space-y-2">
              <Label>Jenis Periode</Label>
              <Select
                value={jenisPeriode}
                onValueChange={(v) => {
                  setJenisPeriode(v as "MINGGUAN" | "BULANAN");
                  setSelectedSiklusId("");
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MINGGUAN">Mingguan</SelectItem>
                  <SelectItem value="BULANAN">Bulanan</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 2. Pilih siklus — hanya baca, tidak bisa membuat siklus baru dari sini */}
            <div className="space-y-2">
              <Label>
                {jenisPeriode === "MINGGUAN" ? "Pilih siklus minggu" : "Siklus Aktif"}
              </Label>

              {siklusLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground h-9 px-3 border rounded-md">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat siklus...
                </div>
              ) : jenisPeriode === "MINGGUAN" ? (
                siklusBulanIni.length > 0 ? (
                  /* Daftar siklus mingguan bulan berjalan */
                  <div className="space-y-1">
                    {siklusBulanIni.map((s) => {
                      const isSelected = selectedSiklusId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedSiklusId(s.id)}
                          className={`w-full flex items-center justify-between text-sm px-3 py-2 rounded-lg border transition-colors ${
                            isSelected
                              ? "border-border-strong bg-primary/5"
                              : "border-border bg-card hover:bg-muted/40"
                          }`}
                        >
                          <span className="text-content-secondary font-medium">{weekLabel(s)}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              SIKLUS_STATUS_CLASS[s.status] ?? ""
                            }`}
                          >
                            {SIKLUS_STATUS_LABEL[s.status] ?? s.status}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  /* Belum ada siklus — arahkan ke halaman utama */
                  <div className="flex items-start gap-2 text-sm text-content-accent bg-warning-bg border border-warning/30 px-3 py-2.5 rounded-lg">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Belum ada siklus minggu ini. Buat siklus terlebih dahulu di halaman{" "}
                      <strong>Delegasi Tugas</strong>.
                    </span>
                  </div>
                )
              ) : (
                /* BULANAN */
                activeSiklus ? (
                  <div className="flex items-center gap-2 text-sm px-3 py-2 border rounded-md bg-muted/40">
                    <span className="text-content-secondary">
                      {activeSiklus.startDate.slice(0, 10)} — {activeSiklus.endDate.slice(0, 10)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-muted text-content-secondary text-xs font-medium">
                      {SIKLUS_STATUS_LABEL[activeSiklus.status] ?? activeSiklus.status}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 text-sm text-content-accent bg-warning-bg border border-warning/30 px-3 py-2.5 rounded-lg">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Belum ada siklus bulanan aktif. Buat siklus terlebih dahulu di halaman{" "}
                      <strong>Delegasi Tugas</strong>.
                    </span>
                  </div>
                )
              )}
            </div>
          </>
        )}

        {/* Hint mode langsung */}
        {mode === "langsung" && (
          <p className="text-sm text-muted-foreground bg-muted/40 border border-border px-3 py-2 rounded-md">
            Tugas akan dibuat tanpa siklus dan langsung aktif.
          </p>
        )}

        {/* 3. Pilih cara delegasi */}
        <div className="space-y-2">
          <Label>Delegasi Berdasarkan</Label>
          <div className="grid grid-cols-2 rounded-md overflow-hidden border border-border">
            <Button
              type="button"
              size="sm"
              variant={targetMode === "rk" ? "default" : "outline"}
              className="rounded-none border-0 gap-1.5"
              onClick={() => handleTargetModeChange("rk")}
            >
              <FileText className="h-3.5 w-3.5" />
              RK Anggota
            </Button>
            <Button
              type="button"
              size="sm"
              variant={targetMode === "kegiatan" ? "default" : "outline"}
              className="rounded-none border-0 border-l border-border gap-1.5"
              onClick={() => handleTargetModeChange("kegiatan")}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Kegiatan
            </Button>
          </div>
        </div>

        {/* 4. Pilih RK Anggota (wajib untuk mode RK) */}
        {targetMode === "rk" && (
          <div className="space-y-2">
            <Label>
              RK Anggota <span className="text-destructive">*</span>
            </Label>
            <Combobox
                allowDeselect={false}
              options={rkOptions}
              value={rkAnggotaId}
              onChange={(v) => {
                setRkAnggotaId(v);
                setKegiatanId("");
              }}
              placeholder="Pilih RK Anggota..."
              searchPlaceholder="Cari RK..."
              emptyText="Tidak ada RK Anggota."
            />
          </div>
        )}

        {/* 5. Pilih Kegiatan */}
        {(targetMode === "kegiatan" || rkAnggotaId) && (
          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              {targetMode === "kegiatan" ? (
                <>
                  Kegiatan <span className="text-destructive">*</span>
                </>
              ) : (
                "Kegiatan (opsional)"
              )}
              {/* Hint jumlah bahan konteks kegiatan yang dipilih */}
              {kegiatanId && jumlahBahan > 0 && (
                <span className="flex items-center gap-0.5 ml-1 text-xs text-muted-foreground font-normal">
                  <BookOpen className="h-3 w-3" />
                  {jumlahBahan} bahan
                </span>
              )}
            </Label>
            <Combobox
                allowDeselect={false}
              options={kegiatanOptions}
              value={kegiatanId}
              onChange={setKegiatanId}
              placeholder="Pilih kegiatan..."
              searchPlaceholder="Cari kegiatan..."
              emptyText={
                targetMode === "kegiatan"
                  ? "Belum ada kegiatan pada tim ini."
                  : proyekId
                    ? "Belum ada kegiatan."
                    : "Pilih RK Anggota dulu."
              }
              disabled={targetMode === "rk" && !proyekId}
            />
          </div>
        )}

        {/* 6. Daftar baris tugas */}
        <div className="space-y-3">
          <Label>Daftar Tugas</Label>

          {rows.map((row, idx) => (
            <div key={idx} className="border border-border rounded-lg p-3 space-y-3 bg-muted/40">
              <div className="flex items-start gap-2">
                <Input
                  value={row.name}
                  onChange={(e) => updateRow(idx, { name: e.target.value })}
                  placeholder={`Nama tugas ${idx + 1}...`}
                  className="flex-1"
                />
                {rows.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => removeRow(idx)}
                    title="Hapus baris ini"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Tenggat</Label>
                  <DatePicker
                    date={row.dueDate ?? null}
                formatStr="dd MMM yyyy"
                    onChange={(d) => updateRow(idx, { dueDate: d })}
                    placeholder="Pilih tanggal"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Output</Label>
                  <Select
                    value={row.output || "none"}
                    onValueChange={(v) => updateRow(idx, { output: v === "none" ? "" : v })}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="— Pilih —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Tidak ada —</SelectItem>
                      {JENIS_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {(kategoriList ?? []).length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Kategori Pekerjaan</Label>
                  <Select
                    value={row.kategoriPekerjaanId || "none"}
                    onValueChange={(v) =>
                      updateRow(idx, { kategoriPekerjaanId: v === "none" ? "" : v })
                    }
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="— Pilih —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Tidak ada —</SelectItem>
                      {(kategoriList ?? []).map((k) => (
                        <SelectItem key={k.id} value={k.id}>
                          {k.nama}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Jumlah Target</Label>
                  <Input
                    type="number"
                    min={0}
                    value={row.jumlahTarget}
                    onChange={(e) => updateRow(idx, { jumlahTarget: e.target.value })}
                    placeholder="Contoh: 2"
                    className="h-9"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Satuan Target</Label>
                  <Select
                    value={row.satuanTarget || "none"}
                    onValueChange={(v) => updateRow(idx, { satuanTarget: v === "none" ? "" : v })}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="— Pilih —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Tidak ada —</SelectItem>
                      <SelectItem value="DOKUMEN">Dokumen</SelectItem>
                      <SelectItem value="KEGIATAN">Kegiatan</SelectItem>
                      <SelectItem value="LAPORAN">Laporan</SelectItem>
                      <SelectItem value="ORANG">Orang</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          ))}

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={addRow}
            className="w-full border-dashed"
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Tambah tugas
          </Button>
        </div>

        {submitError && (
          <p
            ref={errorRef}
            className="text-sm text-destructive bg-destructive/10 border border-destructive/30 px-3 py-2 rounded-lg"
          >
            {submitError}
          </p>
        )}
      </div>
    </FormSheet>
  );
}
