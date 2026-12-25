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
import { format } from "date-fns";
import {
  ChevronDown,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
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
import { PeriodeTugasPicker, usePeriodeTugas } from "./periode-tugas-picker";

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

/** Buat baris tugas kosong dengan nilai default. */
function rowDefault(): TugasRow {
  return { name: "", output: "", dueDate: undefined, kategoriPekerjaanId: "" };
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
 *   1. Untuk kapan: minggu ini/depan (siklus disiapkan otomatis), bulan ini, atau tanpa siklus.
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
  // --- State periode (siklus mingguan disiapkan otomatis di server) ---
  const periodeState = usePeriodeTugas(timId);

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
  const canChooseKegiatan = periodeState.isReady;
  const isSubmitting = bulkCreate.isPending || periodeState.isResolving;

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
          kategoriPekerjaanId: t.kategoriPekerjaanId || undefined,
          name: t.name.trim(),
          output: t.output || undefined,
          // Tanggal lokal dari DatePicker; toISOString() menggeser satu hari di WITA.
          dueDate: t.dueDate ? format(t.dueDate, "yyyy-MM-dd") : undefined,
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
      // Siklus mingguan dibuat/dirilis di server bila belum ada.
      const siklusId = await periodeState.resolveSiklusId();
      await bulkCreate.mutateAsync(tasks.map((t) => ({ ...t, siklusId })));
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
    periodeState.reset();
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

        {/* 2. Pilih Kegiatan */}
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
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-border bg-muted/40 hover:bg-muted text-sm transition-colors"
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
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </button>
                  </CollapsibleTrigger>

                  <CollapsibleContent>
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
