"use client";


/**
 * Modul: Komponen: gantt-create-form.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { Input } from "@/presentation/components/registry-ui/input";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { useKegiatanRKAnggotaList } from "@/presentation/hooks/use-kegiatan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import type { InlineCreatePayload } from "@/presentation/components/task/inline-create-row";

interface GanttCreateFormProps {
  startDate: string;
  dueDate: string;
  kegiatanList: any[];
  onCreate: (payload: InlineCreatePayload) => Promise<boolean>;
  onCancel: () => void;
}

function fmt(str: string) {
  return format(parseISO(str), "dd MMM", { locale: localeId });
}

/** Komponen: GanttCreateForm. */
export function GanttCreateForm({
  startDate,
  dueDate,
  kegiatanList,
  onCreate,
  onCancel,
}: GanttCreateFormProps) {
  const [name, setName] = useState("");
  const [kegiatanId, setKegiatanId] = useState("");
  const [rkAnggotaId, setRkAnggotaId] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: joinData } = useKegiatanRKAnggotaList(kegiatanId);
  const joinList = useMemo(() => joinData?.data ?? [], [joinData?.data]);
  const { data: rkaData } = useRKAnggotaList({}, { enabled: !!kegiatanId });
  const rkaList = useMemo(() => rkaData?.data ?? [], [rkaData?.data]);

  useEffect(() => {
    if (joinList.length === 1 && !rkAnggotaId) {
      setRkAnggotaId(joinList[0].rkAnggotaId ?? joinList[0].id);
    }
  }, [joinList, rkAnggotaId]);

  async function save() {
    if (saving || !name.trim() || !rkAnggotaId) return;
    setSaving(true);
    const ok = await onCreate({
      name: name.trim(),
      rkAnggotaId,
      kegiatanId: kegiatanId || undefined,
      status: "TODO",
      startDate,
      dueDate,
    });
    setSaving(false);
    if (ok) onCancel();
  }

  const canPickRk = !!kegiatanId && joinList.length > 0;

  return (
    <div className="space-y-2.5 w-[260px]">
      <p className="text-[11px] font-medium text-muted-foreground">
        {fmt(startDate)} — {fmt(dueDate)}
      </p>
      <Input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void save();
          } else if (e.key === "Escape") {
            onCancel();
          }
        }}
        placeholder="Nama aktivitas…"
        className="h-8"
      />
      <Select
        value={kegiatanId}
        onValueChange={(v) => {
          setKegiatanId(v);
          setRkAnggotaId("");
        }}
      >
        <SelectTrigger className="h-8 text-xs">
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
        <Select value={rkAnggotaId} onValueChange={setRkAnggotaId} disabled={!canPickRk}>
          <SelectTrigger className="h-8 text-xs">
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
      <div className="flex justify-end gap-2 pt-0.5">
        <Button type="button" variant="ghost" size="sm" className="h-7" onClick={onCancel}>
          Batal
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-7"
          disabled={saving || !name.trim() || !rkAnggotaId}
          onClick={() => void save()}
        >
          {saving && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
          Simpan
        </Button>
      </div>
    </div>
  );
}
