"use client";

/**
 * Modul: Komponen: bagikan-tugas-sheet.tsx
 * Tanggung jawab: Satu form "Bagikan tugas" untuk ketua tim, menggantikan form
 *   Delegasi Tugas per anggota dan Delegasi Massal.
 *
 * Urutan pertanyaan dibuat sependek mungkin untuk pengguna non-teknis:
 *   1. Untuk kapan? (minggu ini/depan, bulan ini, tanpa siklus)
 *   2. Untuk siapa? (ketuk satu atau beberapa anggota)
 *   3. Kegiatan apa? (dicari dengan nama; RK Anggota diurus server)
 *   4. Tugasnya apa? (nama + tenggat berupa hari dalam minggu itu)
 * Output, kategori, dan target disembunyikan di "Detail lain".
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { Check, ChevronDown, Loader2, Plus, Trash2 } from "lucide-react";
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
import { useKegiatanList } from "@/presentation/hooks/use-kegiatan";
import { useKategoriPekerjaan } from "@/presentation/hooks/use-kategori-pekerjaan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { getWitaWeekBounds, witaCalendarDate } from "@/shared/utils/siklus-dates";
import { PeriodeTugasPicker, usePeriodeTugas } from "./periode-tugas-picker";
import {
  buildBagikanTugasTasks,
  defaultTenggat,
  emptyBagikanTugasRow,
  hariTenggatMinggu,
  rekanRk,
  rkMilik,
  rowHasDetail,
  type BagikanTugasRow,
  type RkPilihan,
} from "./bagikan-tugas-payload";

const OUTPUT_OPTIONS = [
  { value: "LAPORAN", label: "Laporan" },
  { value: "PRESENTASI", label: "Presentasi" },
  { value: "RAPAT_KOORDINASI", label: "Rapat / Koordinasi" },
  { value: "DOKUMEN_ADMINISTRASI", label: "Dokumen / Administrasi" },
  { value: "PENGAWASAN_LAPANGAN", label: "Pengawasan Lapangan" },
];

const SATUAN_OPTIONS = [
  { value: "DOKUMEN", label: "Dokumen" },
  { value: "KEGIATAN", label: "Kegiatan" },
  { value: "LAPORAN", label: "Laporan" },
  { value: "ORANG", label: "Orang" },
];

/** Batas tugas per simpan, sama dengan bulkDelegasiSchema. */
const MAX_TASKS = 200;

const kegiatanStorageKey = (timId: string) => `kinara.delegasi.kegiatan.${timId}`;

function inisial(nama: string) {
  return nama
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

export interface BagikanTugasMember {
  id: string;
  namaLengkap: string;
}

export interface BagikanTugasSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timId: string;
  timName: string;
  /** Anggota tim yang bisa diberi tugas (tanpa ketua). */
  members: BagikanTugasMember[];
  /** Anggota yang langsung terpilih saat form dibuka dari baris anggota. */
  initialSelected?: string[];
  /** Dipanggil setelah tugas tersimpan, mis. untuk memuat ulang jumlah tugas. */
  onSaved?: () => void;
}

/** Komponen: BagikanTugasSheet. */
export function BagikanTugasSheet({
  open,
  onOpenChange,
  timId,
  timName,
  members,
  initialSelected,
  onSaved,
}: BagikanTugasSheetProps) {
  const periodeState = usePeriodeTugas(timId);
  const [selected, setSelected] = useState<Set<string>>(new Set(initialSelected ?? []));
  const [kegiatanId, setKegiatanId] = useState("");
  const [rows, setRows] = useState<BagikanTugasRow[]>([emptyBagikanTugasRow()]);
  const [openDetails, setOpenDetails] = useState<Set<number>>(new Set());
  const [submitError, setSubmitError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);

  // Pilihan anggota mengikuti baris yang membuka form.
  const initialKey = (initialSelected ?? []).join(",");
  useEffect(() => {
    if (open) setSelected(new Set(initialKey ? initialKey.split(",") : []));
  }, [open, initialKey]);

  // --- Kegiatan tim, kegiatan terakhir dipakai dipilih otomatis ---
  const { data: kegiatanRes, isLoading: kegiatanLoading } = useKegiatanList(
    { timId, limit: 100 },
    { enabled: open && !!timId },
  );
  const kegiatanList = useMemo(() => kegiatanRes?.data ?? [], [kegiatanRes?.data]);
  const kegiatanOptions: ComboboxOption[] = useMemo(
    () =>
      kegiatanList.map((k) => ({
        value: k.id,
        label: k.name,
        description: [k.code, k.proyek?.name].filter(Boolean).join(" · "),
      })),
    [kegiatanList],
  );
  useEffect(() => {
    if (!open || kegiatanId || kegiatanList.length === 0) return;
    let remembered: string | null = null;
    try {
      remembered = window.localStorage.getItem(kegiatanStorageKey(timId));
    } catch {
      remembered = null;
    }
    if (remembered && kegiatanList.some((k) => k.id === remembered)) {
      setKegiatanId(remembered);
    } else if (kegiatanList.length === 1) {
      setKegiatanId(kegiatanList[0].id);
    }
  }, [open, kegiatanId, kegiatanList, timId]);

  function handleKegiatanChange(id: string) {
    setKegiatanId(id);
    try {
      window.localStorage.setItem(kegiatanStorageKey(timId), id);
    } catch {
      // Penyimpanan peramban bisa diblokir; pilihan cukup berlaku untuk form ini.
    }
  }

  const { data: kategoriList } = useKategoriPekerjaan();

  // --- RK Anggota di proyek kegiatan terpilih ---
  // Server memakai RK anggota yang ada atau membuatnya; ketua hanya ditanya bila
  // anggota punya lebih dari satu RK di proyek itu.
  const proyekId = kegiatanList.find((k) => k.id === kegiatanId)?.proyekId ?? "";
  const { data: rkRes } = useRKAnggotaList(
    { proyekId, limit: "100" },
    { enabled: open && !!proyekId },
  );
  const rkList: RkPilihan[] = useMemo(
    () =>
      (rkRes?.data ?? []).map((rk) => ({
        id: rk.id,
        name: rk.name,
        anggota: (rk.anggota ?? []).map((a) => ({
          pegawaiId: a.pegawaiId,
          namaLengkap: a.pegawai?.namaLengkap,
        })),
      })),
    [rkRes?.data],
  );
  const [rkChoice, setRkChoice] = useState<Record<string, string>>({});
  const selectedMembers = members.filter((m) => selected.has(m.id));
  const rkInfo = selectedMembers.map((m) => {
    const milik = rkMilik(m.id, rkList);
    const chosenId = rkChoice[m.id] && milik.some((rk) => rk.id === rkChoice[m.id]) ? rkChoice[m.id] : milik[0]?.id;
    return { member: m, milik, chosenId };
  });
  const perluPilihRk = rkInfo.filter((x) => x.milik.length > 1);
  const rkBersama = rkInfo.filter((x) => x.milik.length === 1 && x.milik[0].anggota.length > 1);

  // --- Tenggat: hari dalam minggu terpilih ---
  const weekly = periodeState.periode === "MINGGU_INI" || periodeState.periode === "MINGGU_DEPAN";
  const hariMinggu = useMemo(() => {
    if (!weekly) return [];
    const now = new Date();
    const { start } = getWitaWeekBounds(now, periodeState.periode === "MINGGU_DEPAN" ? 1 : 0);
    return hariTenggatMinggu(start, witaCalendarDate(now));
  }, [weekly, periodeState.periode]);
  const tenggatBawaan = weekly ? defaultTenggat(hariMinggu) : null;

  // Ganti periode: tenggat yang dipilih manual bisa di luar minggu baru, jadi kembalikan ke bawaan.
  const periode = periodeState.periode;
  useEffect(() => {
    setRows((prev) => prev.map((r) => ({ ...r, dueDate: undefined })));
  }, [periode]);

  // --- Baris tugas ---
  function updateRow(index: number, patch: Partial<BagikanTugasRow>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }
  function addRow() {
    setRows((prev) => [...prev, emptyBagikanTugasRow()]);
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

  function toggleMember(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const allSelected = members.length > 0 && members.every((m) => selected.has(m.id));

  // --- Simpan ---
  const bulkCreate = useBulkCreateAktivitas();
  const isSubmitting = bulkCreate.isPending || periodeState.isResolving;
  const namedRows = rows.filter((r) => r.name.trim().length > 0).length;
  const totalTugas = namedRows * selected.size;

  useEffect(() => {
    if (submitError && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [submitError]);

  function resetForm() {
    periodeState.reset();
    setSelected(new Set(initialSelected ?? []));
    setKegiatanId("");
    setRkChoice({});
    setRows([emptyBagikanTugasRow()]);
    setOpenDetails(new Set());
    setSubmitError("");
  }

  async function handleSubmit() {
    setSubmitError("");
    if (selected.size === 0) {
      setSubmitError("Pilih minimal satu anggota.");
      return;
    }
    if (!kegiatanId) {
      setSubmitError("Pilih kegiatan untuk tugas ini.");
      return;
    }
    if (namedRows === 0) {
      setSubmitError("Tulis nama tugas terlebih dahulu.");
      return;
    }
    if (totalTugas > MAX_TASKS) {
      setSubmitError(
        `Sekali simpan maksimal ${MAX_TASKS} tugas, sekarang ${totalTugas}. Kurangi anggota atau tugas.`,
      );
      return;
    }

    try {
      // Siklus mingguan dibuat/dirilis di server bila belum ada.
      const siklusId = await periodeState.resolveSiklusId();
      const rkByPegawai: Record<string, string> = {};
      for (const x of perluPilihRk) {
        if (x.chosenId) rkByPegawai[x.member.id] = x.chosenId;
      }
      const tasks = buildBagikanTugasTasks({
        pegawaiIds: selectedMembers.map((m) => m.id),
        rkByPegawai,
        kegiatanId,
        siklusId,
        rows,
        defaultDueDate: tenggatBawaan,
      });
      await bulkCreate.mutateAsync(tasks);
      resetForm();
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      console.error("[bagikan-tugas] gagal menyimpan:", err);
      setSubmitError(
        err instanceof Error && err.message
          ? err.message
          : "Tugas belum tersimpan. Periksa koneksi lalu coba lagi.",
      );
    }
  }

  const submitLabel =
    totalTugas > 0
      ? `Bagikan ${totalTugas} tugas${selected.size > 1 ? ` ke ${selected.size} anggota` : ""}`
      : "Bagikan tugas";

  return (
    <FormSheet
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
      title="Bagikan tugas"
      description={timName}
      footer={
        <>
          <Button type="button" variant="outline" className="h-11 text-base" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            className="h-11 text-base"
            onClick={handleSubmit}
            disabled={isSubmitting || !periodeState.isReady}
          >
            {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-6 text-base">
        {/* 1. Untuk kapan */}
        <PeriodeTugasPicker state={periodeState} />

        {/* 2. Untuk siapa */}
        <section className="space-y-2" aria-labelledby="bagikan-siapa">
          <div className="flex items-center justify-between gap-2">
            <p id="bagikan-siapa" className="text-sm font-medium text-foreground">
              Untuk siapa?
              {selected.size > 0 && (
                <span className="ml-2 font-normal text-muted-foreground">{selected.size} dipilih</span>
              )}
            </p>
            {members.length > 1 && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => setSelected(allSelected ? new Set() : new Set(members.map((m) => m.id)))}
              >
                {allSelected ? "Kosongkan" : "Pilih semua"}
              </Button>
            )}
          </div>
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada anggota lain dalam tim ini.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2" role="group" aria-labelledby="bagikan-siapa">
              {members.map((m) => {
                const checked = selected.has(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={m.namaLengkap}
                    onClick={() => toggleMember(m.id)}
                    className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors duration-fast ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      checked
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border bg-card hover:bg-muted/40"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        checked ? "bg-primary text-primary-foreground" : "bg-primary/10 text-content-secondary"
                      }`}
                      aria-hidden="true"
                    >
                      {checked ? <Check className="h-4 w-4" /> : inisial(m.namaLengkap)}
                    </span>
                    <span className="text-sm text-foreground">{m.namaLengkap}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Kegiatan */}
        <section className="space-y-2">
          <Label className="text-sm">Kegiatan apa?</Label>
          <Combobox
            allowDeselect={false}
            options={kegiatanOptions}
            value={kegiatanId}
            onChange={handleKegiatanChange}
            placeholder={kegiatanLoading ? "Memuat kegiatan..." : "Cari nama kegiatan..."}
            searchPlaceholder="Ketik nama kegiatan..."
            emptyText="Kegiatan tidak ditemukan."
            aria-label="Kegiatan"
            className="h-11"
          />
          {!kegiatanLoading && kegiatanList.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Tim ini belum punya kegiatan. Tambahkan dulu di menu Kegiatan.
            </p>
          )}

          {/* Hanya muncul bila anggota punya lebih dari satu RK di proyek kegiatan ini */}
          {perluPilihRk.map(({ member, milik, chosenId }) => (
            <div key={member.id} className="space-y-1 rounded-lg border border-border bg-muted/25 p-3">
              <Label className="text-sm">Masuk ke rencana kerja {member.namaLengkap} yang mana?</Label>
              <Select
                value={chosenId}
                onValueChange={(v) => setRkChoice((prev) => ({ ...prev, [member.id]: v }))}
              >
                <SelectTrigger className="h-11" aria-label={`Rencana kerja ${member.namaLengkap}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {milik.map((rk) => {
                    const rekan = rekanRk(member.id, rk);
                    return (
                      <SelectItem key={rk.id} value={rk.id}>
                        {rk.name}
                        {rekan.length > 0 ? ` (bersama ${rekan.join(", ")})` : ""}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          ))}
          {rkBersama.map(({ member, milik }) => (
            <p key={member.id} className="text-sm text-muted-foreground">
              Rencana kerja {member.namaLengkap} di kegiatan ini dipakai bersama{" "}
              {rekanRk(member.id, milik[0]).join(", ")}, jadi tugasnya juga terlihat oleh mereka.
            </p>
          ))}
        </section>

        {/* 4. Daftar tugas */}
        <section className="space-y-3">
          <p className="text-sm font-medium text-foreground">Tugasnya apa?</p>
          {rows.map((row, idx) => {
            const detailOpen = openDetails.has(idx) || rowHasDetail(row);
            const due = row.dueDate === undefined ? tenggatBawaan : row.dueDate;
            return (
              <div key={idx} className="space-y-3 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-start gap-2">
                  <Input
                    value={row.name}
                    onChange={(e) => updateRow(idx, { name: e.target.value })}
                    placeholder={idx === 0 ? "Contoh: Rekap hasil pencacahan" : `Nama tugas ${idx + 1}`}
                    aria-label={`Nama tugas ${idx + 1}`}
                    className="h-11 flex-1 text-base"
                  />
                  {rows.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-11 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeRow(idx)}
                      aria-label={`Hapus tugas ${idx + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Tenggat</p>
                  {weekly ? (
                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Tenggat tugas ${idx + 1}`}>
                      {hariMinggu.map((hari) => {
                        const active = due === hari.iso;
                        return (
                          <button
                            key={hari.iso}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={hari.past}
                            onClick={() => updateRow(idx, { dueDate: hari.iso })}
                            className={`min-h-10 rounded-md border px-3 text-sm transition-colors duration-fast ease-out disabled:cursor-not-allowed disabled:opacity-40 ${
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card hover:bg-muted/40"
                            }`}
                          >
                            {hari.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        role="radio"
                        aria-checked={due === null}
                        onClick={() => updateRow(idx, { dueDate: null })}
                        className={`min-h-10 rounded-md border px-3 text-sm transition-colors duration-fast ease-out ${
                          due === null
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card hover:bg-muted/40"
                        }`}
                      >
                        Tanpa tenggat
                      </button>
                    </div>
                  ) : (
                    <DatePicker
                      date={due ? new Date(`${due}T00:00:00`) : null}
                      formatStr="dd MMM yyyy"
                      onChange={(d) => updateRow(idx, { dueDate: d ? format(d, "yyyy-MM-dd") : null })}
                      placeholder="Pilih tanggal"
                      className="h-11"
                    />
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 gap-1 px-1 text-muted-foreground"
                  aria-expanded={detailOpen}
                  onClick={() => toggleDetail(idx)}
                >
                  <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${detailOpen ? "rotate-180" : ""}`} />
                  Detail lain (tidak wajib)
                </Button>

                {detailOpen && (
                  <div className="space-y-3 border-t border-border pt-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Output</Label>
                      <Select
                        value={row.output || "none"}
                        onValueChange={(v) => updateRow(idx, { output: v === "none" ? "" : v })}
                      >
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="— Pilih —" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">— Tidak ada —</SelectItem>
                          {OUTPUT_OPTIONS.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {(kategoriList ?? []).length > 0 && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Kategori pekerjaan</Label>
                        <Select
                          value={row.kategoriPekerjaanId || "none"}
                          onValueChange={(v) => updateRow(idx, { kategoriPekerjaanId: v === "none" ? "" : v })}
                        >
                          <SelectTrigger className="h-10">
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
                        <Label className="text-xs text-muted-foreground">Jumlah target</Label>
                        <Input
                          type="number"
                          min={0}
                          value={row.jumlahTarget}
                          onChange={(e) => updateRow(idx, { jumlahTarget: e.target.value })}
                          placeholder="Contoh: 2"
                          className="h-10"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Satuan target</Label>
                        <Select
                          value={row.satuanTarget || "none"}
                          onValueChange={(v) => updateRow(idx, { satuanTarget: v === "none" ? "" : v })}
                        >
                          <SelectTrigger className="h-10">
                            <SelectValue placeholder="— Pilih —" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">— Tidak ada —</SelectItem>
                            {SATUAN_OPTIONS.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <Button type="button" variant="outline" onClick={addRow} className="h-11 w-full border-dashed text-base">
            <Plus className="mr-1.5 h-4 w-4" />
            Tambah tugas lain
          </Button>
        </section>

        {submitError && (
          <p
            ref={errorRef}
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {submitError}
          </p>
        )}
      </div>
    </FormSheet>
  );
}
