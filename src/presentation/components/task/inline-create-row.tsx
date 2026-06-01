"use client";


/**
 * Modul: Komponen: inline-create-row.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { Loader2, Plus } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Input } from "@/presentation/components/ui/input";
import { Button } from "@/presentation/components/ui/button";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { TableCell, TableRow } from "@/presentation/components/ui/table";
import { useKegiatanRKAnggotaList } from "@/presentation/hooks/use-kegiatan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";

const STATUS_OPTIONS = [
  { value: "TODO", label: "To Do", dot: "bg-slate-400" },
  { value: "IN_PROGRESS", label: "In Progress", dot: "bg-blue-500" },
  { value: "REVIEW", label: "Review", dot: "bg-violet-400" },
  { value: "REVISI", label: "Revisi", dot: "bg-orange-400" },
  { value: "DONE", label: "Selesai", dot: "bg-emerald-500" },
  { value: "BLOCKED", label: "Blocked", dot: "bg-red-400" },
];

export interface InlineCreatePayload {
  name: string;
  rkAnggotaId: string;
  kegiatanId?: string;
  status: string;
  startDate?: string;
  dueDate?: string;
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
      className="bg-navy-50/40 hover:bg-navy-50/40 border-b-2 border-navy-100"
    >
      <TableCell className="px-6 py-2.5 align-top">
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
          className="h-8 border-0 bg-transparent rounded-md shadow-none px-2 placeholder:text-navy-300 font-medium text-navy-900 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-navy-300 focus-visible:bg-white"
          aria-label="Nama aktivitas baru"
        />
      </TableCell>
      <TableCell className="px-6 py-2.5 align-top">
        <div className="space-y-1.5">
          <Select
            value={kegiatanId}
            onValueChange={(v) => {
              setKegiatanId(v);
              setRkAnggotaId("");
            }}
          >
            <SelectTrigger className="h-8 bg-white text-xs">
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
              <SelectTrigger className="h-8 bg-white text-xs">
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
      <TableCell className="px-6 py-2.5 align-top">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-8 bg-white text-xs">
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
      </TableCell>
      <TableCell className="px-6 py-2.5 align-top">
        <DatePicker
          date={startDate}
          onSelect={setStartDate}
          placeholder="Tanggal"
          formatStr="dd MMM yyyy"
          className="h-8 text-xs"
        />
      </TableCell>
      <TableCell className="px-6 py-2.5 align-top">
        <Input
          type="number"
          min={0}
          value={jumlahTarget}
          onChange={(e) => setJumlahTarget(e.target.value)}
          placeholder="0"
          className="h-8 border-warm-200 bg-white text-center"
          aria-label="Jumlah target"
        />
      </TableCell>
      <TableCell className="px-6 py-2.5 align-top">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-8 w-8 hover:bg-navy-100"
          disabled={saving || !name.trim() || !rkAnggotaId}
          onClick={() => void handleSave()}
          title="Simpan aktivitas"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin text-navy-500" />
          ) : (
            <Plus className="h-4 w-4 text-navy-500" />
          )}
        </Button>
      </TableCell>
    </TableRow>
  );
}
