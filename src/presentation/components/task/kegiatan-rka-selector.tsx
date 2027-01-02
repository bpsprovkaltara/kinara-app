"use client";

/**
 * Komponen: KegiatanRKASelector
 * Tanggung jawab: Selector RK Anggota berdasarkan kegiatan yang dipilih.
 * Mengambil daftar join KegiatanRKAnggota untuk suatu kegiatan,
 * lalu menampilkan dropdown pilihan RK Anggota yang tersedia.
 * Auto-select bila hanya ada satu pilihan.
 */

import { useMemo, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { FormError } from "@/presentation/components/ui/form-error";
import {
  useKegiatanRKAnggotaList,
} from "@/presentation/hooks/use-kegiatan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";

export interface KegiatanRKASelectorProps {
  kegiatanId: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}

/**
 * Dropdown RK Anggota yang tersedia untuk kegiatan tertentu.
 * Auto-select bila hanya ada satu join record.
 */
export function KegiatanRKASelector({
  kegiatanId,
  value,
  onChange,
  error,
}: KegiatanRKASelectorProps) {
  const { data: joinData, isLoading } = useKegiatanRKAnggotaList(kegiatanId);
  const joinList = useMemo(() => joinData?.data ?? [], [joinData?.data]);
  const { data: rkaData } = useRKAnggotaList({}, { enabled: joinList.length > 0 });
  const rkaList = rkaData?.data ?? [];

  useEffect(() => {
    if (!isLoading && joinList.length === 1 && !value) {
      onChange(joinList[0].rkAnggotaId ?? joinList[0].id);
    }
  }, [isLoading, joinList, value, onChange]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 h-9 px-3 text-sm text-muted-foreground border rounded-md">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat...
      </div>
    );
  }
  if (joinList.length === 0) {
    return (
      <div className="h-9 px-3 flex items-center text-sm text-muted-foreground border rounded-md bg-muted/40">
        Belum ada RK Anggota pada kegiatan ini
      </div>
    );
  }

  return (
    <>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label="RK Anggota" className={cn(error && "border-destructive")}>
          <SelectValue placeholder="Pilih RK Anggota" />
        </SelectTrigger>
        <SelectContent>
          {joinList.map((j: any) => {
            const rka = rkaList.find((r: any) => r.id === j.rkAnggotaId);
            return (
              <SelectItem key={j.id} value={j.rkAnggotaId ?? j.id}>
                {rka ? `${rka.code} — ${rka.name}` : j.id}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
      <FormError message={error} />
    </>
  );
}
