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
  BookOpen,
  ChevronDown,
  Plus,
  Trash2,
  Loader2,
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
import { useKegiatanBahanList } from "@/presentation/hooks/use-bahan";
import { PeriodeTugasPicker, usePeriodeTugas } from "./periode-tugas-picker";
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

function rowDefault(): TugasRow {
  return { name: "", output: "", dueDate: undefined, kategoriPekerjaanId: "", jumlahTarget: "", satuanTarget: "" };
}

/** Baris punya isian di "Detail lain" sehingga bagian itu perlu tampil terbuka. */
function hasDetail(row: TugasRow): boolean {
  return !!(row.output || row.kategoriPekerjaanId || row.jumlahTarget || row.satuanTarget);
}

const TARGET_STORAGE_KEY = "kinara.delegasi.target";

function readStoredTarget(): DelegasiTargetMode {
  if (typeof window === "undefined") return "rk";
  try {
    return window.localStorage.getItem(TARGET_STORAGE_KEY) === "kegiatan" ? "kegiatan" : "rk";
  } catch {
    return "rk";
  }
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
 * Alur: untuk kapan (minggu ini/depan, bulan ini, tanpa siklus) → target RK/kegiatan
 *       → daftar tugas → delegasikan. Siklus mingguan disiapkan otomatis di server.
 */
export function DelegasiAktivitasSheet({
  open,
  onOpenChange,
  timId,
  pegawai,
}: DelegasiAktivitasSheetProps) {
  // --- State form utama ---
  const periodeState = usePeriodeTugas(timId);
  const [targetMode, setTargetMode] = useState<DelegasiTargetMode>("rk");
  const [rkAnggotaId, setRkAnggotaId] = useState("");
  const [kegiatanId, setKegiatanId] = useState("");
  const [rows, setRows] = useState<TugasRow[]>([rowDefault()]);
  /** Indeks baris yang bagian "Detail lain"-nya dibuka manual. */
  const [openDetails, setOpenDetails] = useState<Set<number>>(new Set());

  // Ingat cara delegasi terakhir (RK Anggota / Kegiatan) per peramban.
  useEffect(() => {
    setTargetMode(readStoredTarget());
  }, []);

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
    setOpenDetails((prev) => {
      const next = new Set<number>();
      for (const i of prev) {
        if (i < index) next.add(i);
        else if (i > index) next.add(i - 1);
      }
      return next;
    });
  }

  function toggleDetail(index: number) {
    setOpenDetails((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function handleTargetModeChange(nextMode: DelegasiTargetMode) {
    setTargetMode(nextMode);
    setRkAnggotaId("");
    setKegiatanId("");
    try {
      window.localStorage.setItem(TARGET_STORAGE_KEY, nextMode);
    } catch {
      // Penyimpanan peramban bisa diblokir; pilihan cukup berlaku untuk form ini.
    }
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

    try {
      // Siklus mingguan dibuat/dirilis di server bila belum ada.
      const siklusId = await periodeState.resolveSiklusId();
      const tasks = buildDelegasiAktivitasTasks({
        targetMode,
        rows: validRows,
        rkAnggotaId,
        pegawaiId: pegawai.id,
        kegiatanId: kegiatanId || undefined,
        siklusId,
      });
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
    periodeState.reset();
    setTargetMode(readStoredTarget());
    setRkAnggotaId("");
    setKegiatanId("");
    setRows([rowDefault()]);
    setOpenDetails(new Set());
    setSubmitError("");
  }

  const isSubmitting = bulkCreate.isPending || periodeState.isResolving;

  return (
    <FormSheet
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
      title={`Delegasi Tugas — ${pegawai.namaLengkap}`}
      description="Buat satu atau beberapa tugas untuk anggota ini."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || !periodeState.isReady}>
            {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Delegasikan Tugas
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* 1. Untuk kapan — siklus mingguan disiapkan otomatis */}
        <PeriodeTugasPicker state={periodeState} />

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

              <div className="grid grid-cols-2 gap-2 items-end">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Tenggat</Label>
                  <DatePicker
                    date={row.dueDate ?? null}
                formatStr="dd MMM yyyy"
                    onChange={(d) => updateRow(idx, { dueDate: d })}
                    placeholder="Pilih tanggal"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="justify-start gap-1 text-muted-foreground"
                  aria-expanded={openDetails.has(idx) || hasDetail(row)}
                  onClick={() => toggleDetail(idx)}
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      openDetails.has(idx) || hasDetail(row) ? "rotate-180" : ""
                    }`}
                  />
                  Detail lain
                </Button>
              </div>

              {/* Output, kategori, dan target jarang dipakai: disembunyikan sampai dibuka */}
              {(openDetails.has(idx) || hasDetail(row)) && (
                <div className="space-y-3 border-t border-border pt-3">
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
              )}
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
