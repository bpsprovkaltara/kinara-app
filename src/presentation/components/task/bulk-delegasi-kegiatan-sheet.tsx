"use client";

/**
 * Modul: Komponen: bulk-delegasi-kegiatan-sheet.tsx
 * Tanggung jawab: Form sheet untuk delegasi massal tugas dari ketua tim ke banyak anggota
 *   sekaligus, terikat pada satu kegiatan dan siklus periodik.
 *
 * Catatan desain:
 *   - Pilih kegiatan langsung; RK Ketua/Proyek diselesaikan dari tim aktif.
 *   - Anggota dipilih via MultiSelectCombobox; value = target key RK/pegawai.
 *   - Tugas Bersama diterapkan ke SEMUA anggota terpilih.
 *   - Tugas Khusus per anggota ditambahkan via collapsible accordion per anggota.
 *   - Fan-out ke POST /api/v1/aktivitas/bulk via useBulkCreateAktivitas.
 *   - Batas 200 tugas per operasi (sesuai bulkDelegasiSchema yang diperbarui).
 */

import { useState, useMemo, useEffect, useRef } from "react";
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/presentation/components/ui/collapsible";
import { Combobox, type ComboboxOption } from "@/presentation/components/registry-ui/combobox";
import { DatePicker } from "@/presentation/components/registry-ui/date-picker";
import { MultiSelectCombobox } from "@/presentation/components/shared/multi-select-combobox";
import { useBulkCreateAktivitas } from "@/presentation/hooks/use-aktivitas";
import { useRKKetuaList } from "@/presentation/hooks/use-rk-ketua";
import { useProyekList } from "@/presentation/hooks/use-proyek";
import { useKegiatanList, useKegiatanRKAnggotaList } from "@/presentation/hooks/use-kegiatan";
import { useKategoriPekerjaan } from "@/presentation/hooks/use-kategori-pekerjaan";
import { useAnggotaTimList } from "@/presentation/hooks/use-tim";
import {
  useSiklusPenugasan,
  type SiklusPenugasanDTO,
} from "@/presentation/hooks/use-siklus-penugasan";
import { getWeekBounds, isCrossMonth } from "@/shared/utils/siklus-dates";

/** Tipe baris tugas yang sedang disusun di form sebelum submit. */
interface TugasRow {
  name: string;
  output: string;
  dueDate: Date | undefined;
  kategoriPekerjaanId: string;
}

/** Opsi output/jenis tugas yang tersedia. */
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

/** Buat baris tugas kosong dengan nilai default. */
function rowDefault(): TugasRow {
  return { name: "", output: "", dueDate: undefined, kategoriPekerjaanId: "" };
}

/**
 * Hitung label "Minggu ke-N (D Mon – D Mon)" dari startDate siklus.
 * Sama persis dengan helper di delegasi-aktivitas-sheet — perlu konsisten.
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

/** Render satu baris tugas (name, output, dueDate, kategori). */
function TugasRowItem({
  row,
  idx,
  totalRows,
  onUpdate,
  onRemove,
  kategoriList,
}: {
  row: TugasRow;
  idx: number;
  totalRows: number;
  onUpdate: (patch: Partial<TugasRow>) => void;
  onRemove: () => void;
  kategoriList: { id: string; nama: string }[];
}) {
  return (
    <div className="border border-border rounded-lg p-3 space-y-3 bg-muted/40">
      <div className="flex items-start gap-2">
        <Input
          value={row.name}
          onChange={(e) => onUpdate({ name: e.target.value })}
          placeholder={`Nama tugas ${idx + 1}...`}
          className="flex-1"
        />
        {totalRows > 1 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="shrink-0 text-muted-foreground hover:text-destructive"
            onClick={onRemove}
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
            onChange={(d) => onUpdate({ dueDate: d })}
            placeholder="Pilih tanggal"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Output</Label>
          <Select
            value={row.output || "none"}
            onValueChange={(v) => onUpdate({ output: v === "none" ? "" : v })}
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

      {kategoriList.length > 0 && (
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Kategori Pekerjaan</Label>
          <Select
            value={row.kategoriPekerjaanId || "none"}
            onValueChange={(v) => onUpdate({ kategoriPekerjaanId: v === "none" ? "" : v })}
          >
            <SelectTrigger className="h-9">
              <SelectValue placeholder="— Pilih —" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— Tidak ada —</SelectItem>
              {kategoriList.map((k) => (
                <SelectItem key={k.id} value={k.id}>
                  {k.nama}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

interface BulkDelegasiKegiatanSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timId: string;
  periodeId: string;
}

/**
 * Komponen: BulkDelegasiKegiatanSheet.
 * Sheet form untuk ketua tim membuat banyak aktivitas sekaligus ke banyak anggota
 * via satu kegiatan.
 *
 * Alur:
 *   1. Toggle mode siklus/langsung + jenisPeriode + pilih siklus (baca saja).
 *   2. Pilih kegiatan dari proyek yang berada di bawah RK Ketua tim aktif.
 *   3. Pilih anggota (multi-select) dari RKAnggota proyek dan anggota tim tanpa RK.
 *   4. Definisi Tugas Bersama (diterapkan ke SEMUA anggota terpilih).
 *   5. Tugas Khusus per anggota via collapsible accordion.
 *   6. Submit fan-out ke POST /api/v1/aktivitas/bulk.
 */
export function BulkDelegasiKegiatanSheet({
  open,
  onOpenChange,
  timId,
  periodeId: _periodeId,
}: BulkDelegasiKegiatanSheetProps) {
  // --- State mode & siklus ---
  const [mode, setMode] = useState<"siklus" | "langsung">("siklus");
  const [jenisPeriode, setJenisPeriode] = useState<"MINGGUAN" | "BULANAN">("MINGGUAN");
  const [selectedSiklusId, setSelectedSiklusId] = useState("");

  // --- State pemilihan kegiatan ---
  const [kegiatanId, setKegiatanId] = useState("");

  // --- State anggota terpilih (nilai = target key "rk:{id}" atau "pegawai:{id}") ---
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  // --- State tugas bersama ---
  const [tugasBersama, setTugasBersama] = useState<TugasRow[]>([rowDefault()]);

  // --- State tugas khusus per anggota: Record<targetKey, TugasRow[]> ---
  const [tugasKhusus, setTugasKhusus] = useState<Record<string, TugasRow[]>>({});

  // --- State accordion: Set of targetKey yang sedang dibuka ---
  const [openAccordions, setOpenAccordions] = useState<Set<string>>(new Set());

  // --- Data siklus ---
  const now = useMemo(() => new Date(), []);
  const { data: siklusRes, isLoading: siklusLoading } = useSiklusPenugasan(timId, jenisPeriode);

  // Filter siklus bulan berjalan (untuk MINGGUAN)
  const siklusBulanIni = useMemo(() => {
    const list = siklusRes?.data ?? [];
    if (jenisPeriode !== "MINGGUAN") return list;
    return list.filter((s) => {
      const start = new Date(s.startDate);
      return start.getMonth() === now.getMonth() && start.getFullYear() === now.getFullYear();
    });
  }, [siklusRes?.data, jenisPeriode, now]);

  // Siklus aktif (BULANAN: dirilis/berjalan; MINGGUAN: yang dipilih atau default)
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

  // --- Data RK Ketua dan Proyek tim aktif untuk memfilter kegiatan di belakang layar ---
  const { data: rkKetuaRes, isLoading: rkKetuaLoading } = useRKKetuaList({ timId });
  const rkKetuaList = useMemo(() => rkKetuaRes?.data ?? [], [rkKetuaRes?.data]);
  const rkKetuaIds = useMemo(
    () => new Set(rkKetuaList.map((rk) => rk.id)),
    [rkKetuaList],
  );
  const { data: proyekRes, isLoading: proyekLoading } = useProyekList({});
  const proyekList = useMemo(
    () => (proyekRes?.data ?? []).filter((p) => rkKetuaIds.has(p.rkKetuaId)),
    [proyekRes?.data, rkKetuaIds],
  );
  const proyekIds = useMemo(() => new Set(proyekList.map((p) => p.id)), [proyekList]);

  // Reset anggota saat kegiatan berubah
  function handleKegiatanChange(id: string) {
    setKegiatanId(id);
    setSelectedMembers([]);
    setTugasKhusus({});
    setOpenAccordions(new Set());
  }

  // --- Data Kegiatan dari proyek yang berada di bawah tim aktif ---
  const { data: kegiatanRes, isLoading: kegiatanLoading } = useKegiatanList({});
  const isLoadingKegiatanOptions = rkKetuaLoading || proyekLoading || kegiatanLoading;
  const kegiatanList = useMemo(
    () => (kegiatanRes?.data ?? []).filter((k) => proyekIds.has(k.proyekId)),
    [kegiatanRes?.data, proyekIds],
  );
  const kegiatanOptions: ComboboxOption[] = useMemo(
    () =>
      kegiatanList.map((k) => {
        const proyek = proyekList.find((p) => p.id === k.proyekId);
        return {
          value: k.id,
          label: `${k.code} — ${k.name}`,
          description: proyek ? `${proyek.code} — ${proyek.name}` : undefined,
        };
      }),
    [kegiatanList, proyekList],
  );

  // --- Data Anggota (RKAnggota proyek + anggota tim yang belum punya RK) ---
  const { data: rkAnggotaRes } = useKegiatanRKAnggotaList(kegiatanId);
  const { data: anggotaTimRes } = useAnggotaTimList(timId);
  const rkAnggotaJoinList = useMemo(() => rkAnggotaRes?.data ?? [], [rkAnggotaRes?.data]);
  const anggotaTimList = useMemo(() => anggotaTimRes?.data ?? [], [anggotaTimRes?.data]);

  // Bangun opsi multi-select dari RK yang sudah ada dan anggota tim yang perlu auto-RK.
  // Tipe KegiatanRKAnggotaJoin di hook belum menyertakan field `rkAnggota` meski API mengembalikannya;
  // cast ke unknown dulu agar TypeScript tidak komplain pada properti runtime tambahan.
  const anggotaOptions = useMemo(() => {
    const timPegawaiIds = new Set(
      anggotaTimList.map((anggota) => anggota.pegawaiId).filter(Boolean),
    );
    const pegawaiWithRK = new Set<string>();

    const existingRKOptions = rkAnggotaJoinList
      .map((item) => {
        const raw = item as unknown as {
          rkAnggotaId: string;
          rkAnggota?: {
            code?: string;
            anggota?: { pegawaiId?: string; pegawai?: { namaLengkap?: string } }[];
          };
        };

        const matchingAnggota =
          raw.rkAnggota?.anggota?.filter((anggota) =>
            anggota.pegawaiId ? timPegawaiIds.has(anggota.pegawaiId) : false,
          ) ?? [];
        for (const anggota of matchingAnggota) {
          if (anggota.pegawaiId) pegawaiWithRK.add(anggota.pegawaiId);
        }

        const namaAnggota =
          matchingAnggota
            .map((a) => a.pegawai?.namaLengkap)
            .filter(Boolean)
            .join(", ") || "—";
        const code = raw.rkAnggota?.code ?? item.rkAnggotaId;
        return {
          value: `rk:${item.rkAnggotaId}`,
          label: namaAnggota,
          description: code,
        };
      })
      .filter((option) => option.label !== "—");

    const missingRKOptions = anggotaTimList
      .filter((anggota) => anggota.pegawaiId && !pegawaiWithRK.has(anggota.pegawaiId))
      .map((anggota) => ({
        value: `pegawai:${anggota.pegawaiId}`,
        label: anggota.pegawai?.namaLengkap ?? "Tanpa nama",
        description: "Akan dibuatkan RK Anggota otomatis",
      }));

    return [...existingRKOptions, ...missingRKOptions];
  }, [anggotaTimList, rkAnggotaJoinList]);

  // --- Data Kategori Pekerjaan ---
  const { data: kategoriList } = useKategoriPekerjaan();
  const kategori = useMemo(() => kategoriList ?? [], [kategoriList]);

  // --- Manajemen baris Tugas Bersama ---
  function updateBersama(idx: number, patch: Partial<TugasRow>) {
    setTugasBersama((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }
  function addBersama() {
    setTugasBersama((prev) => [...prev, rowDefault()]);
  }
  function removeBersama(idx: number) {
    setTugasBersama((prev) => prev.filter((_, i) => i !== idx));
  }

  // --- Manajemen baris Tugas Khusus per anggota ---
  function updateKhusus(targetKey: string, idx: number, patch: Partial<TugasRow>) {
    setTugasKhusus((prev) => ({
      ...prev,
      [targetKey]: (prev[targetKey] ?? []).map((r, i) =>
        i === idx ? { ...r, ...patch } : r,
      ),
    }));
  }
  function addKhusus(targetKey: string) {
    setTugasKhusus((prev) => ({
      ...prev,
      [targetKey]: [...(prev[targetKey] ?? []), rowDefault()],
    }));
  }
  function removeKhusus(targetKey: string, idx: number) {
    setTugasKhusus((prev) => ({
      ...prev,
      [targetKey]: (prev[targetKey] ?? []).filter((_, i) => i !== idx),
    }));
  }
  function toggleAccordion(targetKey: string) {
    setOpenAccordions((prev) => {
      const next = new Set(prev);
      if (next.has(targetKey)) next.delete(targetKey);
      else next.add(targetKey);
      return next;
    });
  }

  // --- Kalkulasi ringkasan sebelum submit ---
  const estimasi = useMemo(() => {
    const validBersama = tugasBersama.filter((r) => r.name.trim().length > 0).length;
    let totalKhusus = 0;
    for (const rkId of selectedMembers) {
      totalKhusus += (tugasKhusus[rkId] ?? []).filter((r) => r.name.trim().length > 0).length;
    }
    const perAnggota = validBersama;
    const total = perAnggota * selectedMembers.length + totalKhusus;
    return { validBersama, total, perAnggota };
  }, [tugasBersama, tugasKhusus, selectedMembers]);

  // --- Submit ---
  const bulkCreate = useBulkCreateAktivitas();
  const [submitError, setSubmitError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);
  const canChooseKegiatan =
    mode === "langsung" ||
    (mode === "siklus" &&
      (jenisPeriode === "MINGGUAN" ? !!selectedSiklusId : !!activeSiklus));

  useEffect(() => {
    if (submitError && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [submitError]);

  async function handleSubmit() {
    setSubmitError("");

    // Validasi anggota terpilih
    if (selectedMembers.length === 0) {
      setSubmitError("Pilih minimal satu anggota terlebih dahulu.");
      return;
    }

    // Hitung effectiveSiklusId — sama dengan pola di delegasi-aktivitas-sheet
    const effectiveSiklusId =
      mode === "siklus"
        ? (jenisPeriode === "MINGGUAN" ? selectedSiklusId : activeSiklus?.id) ?? undefined
        : undefined;

    // Bangun array tasks (fan-out per anggota)
    const tasks: {
      rkAnggotaId?: string;
      pegawaiId?: string;
      kegiatanId?: string;
      siklusId?: string;
      kategoriPekerjaanId?: string;
      name: string;
      output?: string;
      dueDate?: string;
    }[] = [];

    for (const targetKey of selectedMembers) {
      const semua = [...tugasBersama, ...(tugasKhusus[targetKey] ?? [])];
      const [targetType, targetId] = targetKey.split(":");
      if (!targetId || (targetType !== "rk" && targetType !== "pegawai")) continue;
      for (const t of semua) {
        if (!t.name.trim()) continue;
        tasks.push({
          ...(targetType === "rk" ? { rkAnggotaId: targetId } : { pegawaiId: targetId }),
          kegiatanId: kegiatanId || undefined,
          siklusId: effectiveSiklusId,
          kategoriPekerjaanId: t.kategoriPekerjaanId || undefined,
          name: t.name.trim(),
          output: t.output || undefined,
          dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : undefined,
        });
      }
    }

    if (tasks.length === 0) {
      setSubmitError("Minimal satu tugas harus memiliki nama.");
      return;
    }

    // Cek batas 200 tugas per operasi (sesuai bulkDelegasiSchema)
    if (tasks.length > 200) {
      setSubmitError(
        `Total tugas (${tasks.length}) melebihi batas 200 per operasi. Kurangi jumlah anggota atau baris tugas.`,
      );
      return;
    }

    try {
      await bulkCreate.mutateAsync(tasks);
      resetForm();
      onOpenChange(false);
    } catch (err) {
      console.error("[bulk-delegasi] bulk create failed:", err);
      const message =
        err instanceof Error ? err.message : "Gagal membuat tugas. Silakan coba lagi.";
      setSubmitError(message);
    }
  }

  function resetForm() {
    setMode("siklus");
    setJenisPeriode("MINGGUAN");
    setSelectedSiklusId("");
    setKegiatanId("");
    setSelectedMembers([]);
    setTugasBersama([rowDefault()]);
    setTugasKhusus({});
    setOpenAccordions(new Set());
    setSubmitError("");
  }

  // Helper: ambil label anggota dari targetKey untuk accordion header.
  function labelAnggota(targetKey: string): string {
    const opt = anggotaOptions.find((o) => o.value === targetKey);
    return opt ? `${opt.label} — ${opt.description ?? ""}` : targetKey;
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
      title="Delegasi Massal per Kegiatan"
      description="Buat tugas ke banyak anggota sekaligus dalam satu kegiatan."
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
        {/* 0. Toggle mode penugasan */}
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

            {/* 2. Pilih siklus — hanya baca; buat siklus di halaman Delegasi Tugas */}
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
                  <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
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

        {/* 3. Pilih Kegiatan */}
        {canChooseKegiatan && (
          <div className="space-y-2">
            <Label>
              Kegiatan <span className="text-destructive">*</span>
            </Label>
            {isLoadingKegiatanOptions ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground h-9 px-3 border rounded-md bg-muted/40">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat kegiatan...
              </div>
            ) : (
              <Combobox
                allowDeselect={false}
                options={kegiatanOptions}
                value={kegiatanId}
                onChange={handleKegiatanChange}
                placeholder="Pilih Kegiatan..."
                searchPlaceholder="Cari kegiatan..."
                emptyText="Belum ada kegiatan pada proyek tim ini."
              />
            )}
          </div>
        )}

        {/* 4. Pilih Anggota (multi-select) */}
        {kegiatanId && (
          <div className="space-y-2">
            <Label>
              Anggota <span className="text-destructive">*</span>
            </Label>
            {anggotaOptions.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">
                Belum ada anggota tim aktif untuk penugasan ini.
              </p>
            ) : (
              <MultiSelectCombobox
                options={anggotaOptions}
                value={selectedMembers}
                onChange={setSelectedMembers}
                placeholder="Pilih anggota..."
                searchPlaceholder="Cari anggota..."
                emptyText="Tidak ada anggota."
              />
            )}
          </div>
        )}

        {/* 5. Tugas Bersama */}
        {kegiatanId && (
          <div className="space-y-3">
            <Label>Tugas Bersama</Label>
            <p className="text-xs text-muted-foreground">
              Diterapkan ke semua anggota terpilih.
            </p>

            {tugasBersama.map((row, idx) => (
              <TugasRowItem
                key={idx}
                row={row}
                idx={idx}
                totalRows={tugasBersama.length}
                onUpdate={(patch) => updateBersama(idx, patch)}
                onRemove={() => removeBersama(idx)}
                kategoriList={kategori}
              />
            ))}

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addBersama}
              className="w-full border-dashed"
            >
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Tambah tugas bersama
            </Button>
          </div>
        )}

        {/* 6. Tugas Khusus per anggota (accordion) */}
        {kegiatanId && selectedMembers.length > 0 && (
          <div className="space-y-2">
            <Label>Tugas Khusus (opsional)</Label>
            <p className="text-xs text-muted-foreground">
              Tugas tambahan khusus untuk anggota tertentu.
            </p>

            {selectedMembers.map((targetKey) => {
              const isOpen = openAccordions.has(targetKey);
              const khususRows = tugasKhusus[targetKey] ?? [];
              return (
                <Collapsible
                  key={targetKey}
                  open={isOpen}
                  onOpenChange={() => toggleAccordion(targetKey)}
                >
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-border bg-muted/40 hover:bg-muted text-sm transition-colors duration-fast ease-out"
                    >
                      <span className="text-content-secondary font-medium truncate text-left">
                        {labelAnggota(targetKey)}
                      </span>
                      <div className="flex items-center gap-2 shrink-0 ml-2">
                        {khususRows.length > 0 && (
                          <span className="text-xs bg-primary/10 text-content-secondary px-1.5 py-0.5 rounded-full">
                            {khususRows.length} tugas
                          </span>
                        )}
                        <ChevronRight
                          className={cn(
                            "h-4 w-4 text-muted-foreground transition-transform duration-200 ease-in-out",
                            isOpen && "rotate-90",
                          )}
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  </CollapsibleTrigger>

                  {/* -mx-1/px-1 dan -mb-1/pb-1 memberi ruang cincin fokus input di dalam konten yang overflow-hidden saat beranimasi. */}
                  <CollapsibleContent className="-mx-1 px-1 -mb-1 pb-1">
                    <div className="mt-2 pl-2 space-y-2 border-l-2 border-border">
                      {khususRows.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic px-2">
                          Belum ada tugas khusus untuk anggota ini.
                        </p>
                      ) : (
                        khususRows.map((row, idx) => (
                          <TugasRowItem
                            key={idx}
                            row={row}
                            idx={idx}
                            totalRows={khususRows.length}
                            onUpdate={(patch) => updateKhusus(targetKey, idx, patch)}
                            onRemove={() => removeKhusus(targetKey, idx)}
                            kategoriList={kategori}
                          />
                        ))
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => addKhusus(targetKey)}
                        className="w-full border-dashed mt-1"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1.5" />
                        Tambah tugas khusus
                      </Button>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </div>
        )}

        {/* Ringkasan estimasi tugas */}
        {selectedMembers.length > 0 && estimasi.total > 0 && (
          <p className="text-xs text-muted-foreground bg-muted/40 border border-border px-3 py-2 rounded-md">
            Estimasi: {estimasi.validBersama} tugas bersama × {selectedMembers.length} anggota ={" "}
            {estimasi.total} tugas
            {estimasi.total > 200 && (
              <span className="text-destructive font-medium ml-1">
                (melebihi batas 200 — kurangi tugas atau anggota)
              </span>
            )}
          </p>
        )}

        {/* Pesan error submit */}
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
