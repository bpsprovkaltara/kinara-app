"use client";


/**
 * Modul: Komponen: inline-create-row.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { Loader2, Plus } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
import { Input } from "@/presentation/components/registry-ui/input";
import { Button } from "@/presentation/components/registry-ui/button";
import { DateRangePicker } from "@/presentation/components/registry-ui/date-range-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { TableCell, TableRow } from "@/presentation/components/registry-ui/table";
import { useKegiatanRKAnggotaList } from "@/presentation/hooks/use-kegiatan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { JENIS_TASK_OPTIONS } from "@/shared/constants/task.constants";

const STATUS_OPTIONS = [
  { value: "TODO", label: "To Do", dot: "bg-muted-foreground" },
  { value: "IN_PROGRESS", label: "In Progress", dot: "bg-info" },
  { value: "REVISI", label: "Revisi", dot: "bg-warning" },
  { value: "BLOCKED", label: "Blocked", dot: "bg-destructive" },
];

// w-0 min-w-full: isian mengikuti lebar kolom; nama kegiatan panjang tidak melebarkannya.
const INLINE_FIELD_CLASS =
  "w-0 min-w-full overflow-hidden h-8 border-0 bg-transparent rounded-md shadow-none px-2 text-xs text-content-secondary focus:ring-1 focus:ring-inset focus:ring-ring focus:bg-card data-[placeholder]:text-content-secondary";

const INLINE_INPUT_CLASS =
  "h-8 border-0 bg-transparent rounded-md shadow-none px-2 placeholder:text-muted-foreground text-content-secondary focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring focus-visible:bg-card";

export interface InlineCreatePayload {
  name: string;
  rkAnggotaId: string;
  kegiatanId?: string;
  status: string;
  startDate?: string;
  dueDate?: string;
  output?: string;
  jumlahTarget?: number;
}

interface InlineCreateRowProps {
  kegiatanList: any[];
  onCreate: (payload: InlineCreatePayload) => Promise<boolean>;
}

/** Komponen: InlineCreateRow. */
export function InlineCreateRow({ kegiatanList, onCreate }: InlineCreateRowProps) {
  const rowRef = useRef<HTMLTableRowElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [kegiatanId, setKegiatanId] = useState("");
  const [rkAnggotaId, setRkAnggotaId] = useState("");
  const [status, setStatus] = useState("TODO");
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [output, setOutput] = useState("");
  const [jumlahTarget, setJumlahTarget] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: joinData } = useKegiatanRKAnggotaList(kegiatanId);
  const joinList = useMemo(() => joinData?.data ?? [], [joinData?.data]);
  const { data: rkaData } = useRKAnggotaList({}, { enabled: !!kegiatanId });
  const rkaList = useMemo(() => rkaData?.data ?? [], [rkaData?.data]);

  function reset() {
    setName("");
    setKegiatanId("");
    setRkAnggotaId("");
    setStatus("TODO");
    setStartDate(undefined);
    setDueDate(undefined);
    setOutput("");
    setJumlahTarget("");
  }

  async function handleSave() {
    if (saving || !name.trim() || !rkAnggotaId) return;
    setSaving(true);
    const ok = await onCreate({
      name: name.trim(),
      rkAnggotaId,
      kegiatanId: kegiatanId || undefined,
      status,
      startDate: startDate ? format(startDate, "yyyy-MM-dd") : undefined,
      dueDate: dueDate ? format(dueDate, "yyyy-MM-dd") : undefined,
      output: output || undefined,
      jumlahTarget: jumlahTarget ? Number(jumlahTarget) : undefined,
    });
    setSaving(false);
    if (ok) {
      reset();
      nameRef.current?.focus();
    }
  }

  // Save when focus leaves the entire row (ignoring Radix portal popups).
  function handleRowBlur() {
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (rowRef.current?.contains(active)) return;
      if (active?.closest?.("[data-radix-popper-content-wrapper]")) return;
      void handleSave();
    });
  }

  const canPickRk = !!kegiatanId && joinList.length > 0;

  return (
    <TableRow
      ref={rowRef}
      onBlur={handleRowBlur}
      data-stack="form"
      className={cn("bg-primary/5 hover:bg-primary/5 border-b-2 border-border", FADE_IN)}
    >
      <TableCell className="px-3 py-2.5 align-top">
        <Input
          ref={nameRef}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleSave();
            }
          }}
          placeholder="Ketik aktivitas baru…"
          className={cn(INLINE_INPUT_CLASS, "font-medium text-foreground")}
          aria-label="Nama aktivitas baru"
        />
      </TableCell>
      <TableCell data-label="Kegiatan / RK" className="px-3 py-2.5 align-top">
        <div className="min-w-24 space-y-1.5">
          <Select
            value={kegiatanId}
            onValueChange={(v) => {
              setKegiatanId(v);
              setRkAnggotaId("");
            }}
          >
            <SelectTrigger className={INLINE_FIELD_CLASS} aria-label="Pilih Kegiatan">
              <SelectValue placeholder="Pilih Kegiatan" />
            </SelectTrigger>
            <SelectContent>
              {kegiatanList.map((k: any) => (
                <SelectItem key={k.id} value={k.id}>
                  {k.code} — {k.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {kegiatanId && (
            <Select
              value={rkAnggotaId}
              onValueChange={setRkAnggotaId}
              disabled={!canPickRk}
            >
              <SelectTrigger className={INLINE_FIELD_CLASS} aria-label="Pilih RK Anggota">
                <SelectValue
                  placeholder={canPickRk ? "Pilih RK Anggota" : "Tidak ada RK Anggota"}
                />
              </SelectTrigger>
              <SelectContent>
                {joinList.map((j: any) => {
                  const rka = rkaList.find((r: any) => r.id === j.rkAnggotaId);
                  const value = j.rkAnggotaId ?? j.id;
                  return (
                    <SelectItem key={j.id} value={value}>
                      {rka ? `${rka.code} — ${rka.name}` : value}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}
        </div>
      </TableCell>
      <TableCell data-label="Status" className="px-3 py-2.5 align-top">
        <div className="min-w-24">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className={INLINE_FIELD_CLASS} aria-label="Status aktivitas">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  <span className="flex items-center gap-2">
                    <span className={cn("w-2 h-2 rounded-full", o.dot)} />
                    {o.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </TableCell>
      <TableCell data-label="Tanggal" className="px-3 py-2.5 align-top">
        <div className="min-w-24">
          <DateRangePicker
            range={{ from: startDate, to: dueDate }}
            onChange={(range) => {
              setStartDate(range?.from);
              setDueDate(range?.to);
            }}
            placeholder="Rentang tanggal"
            className={cn(
              INLINE_FIELD_CLASS,
              "justify-start hover:bg-card text-left font-normal",
            )}
          />
        </div>
      </TableCell>
      <TableCell data-label="Output / Target" className="px-3 py-2.5 align-top">
        <div className="min-w-20">
          <Select value={output} onValueChange={setOutput}>
            <SelectTrigger className={INLINE_FIELD_CLASS} aria-label="Output">
              <SelectValue placeholder="Output" />
            </SelectTrigger>
            <SelectContent>
              {JENIS_TASK_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="number"
            min={0}
            value={jumlahTarget}
            onChange={(e) => setJumlahTarget(e.target.value)}
            placeholder="Target"
            className={cn(INLINE_INPUT_CLASS, "text-xs")}
            aria-label="Jumlah target"
          />
        </div>
      </TableCell>
      {/* Kolom KIPAPP: aktivitas baru belum punya status kirim. */}
      <TableCell />
      <TableCell className="sticky right-0 bg-card shadow-[inset_1px_0_0_var(--color-border)] px-2 py-2.5 align-top">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-8 w-8 hover:bg-primary/10"
          disabled={saving || !name.trim() || !rkAnggotaId}
          onClick={() => void handleSave()}
          title="Simpan aktivitas"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <Plus className="h-4 w-4 text-muted-foreground" />
          )}
        </Button>
      </TableCell>
    </TableRow>
  );
}
