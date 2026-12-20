"use client";

/**
 * Modul: Komponen: proyek-detail-header.tsx
 * Tanggung jawab: Kartu header halaman detail proyek — informasi utama proyek
 * (status, nama, deskripsi, PIC, tim, RK Ketua, IKI JPT, tanggal) beserta
 * tombol Edit dan Hapus.
 */

import { Pencil, Trash2 } from "lucide-react";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { Button } from "@/presentation/components/registry-ui/button";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";

/** Fungsi bantu format tanggal lokal Indonesia */
function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Props untuk ProyekDetailHeader */
interface ProyekDetailHeaderProps {
  proyek: any;
  readOnly?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * Kartu header halaman detail proyek.
 * Menampilkan informasi utama proyek dan tombol aksi Edit/Hapus.
 */
export function ProyekDetailHeader({
  proyek,
  readOnly = false,
  onEdit,
  onDelete,
}: ProyekDetailHeaderProps) {
  const rkKetua = proyek.rkKetua;
  const ikiJpt = rkKetua?.ikiJpt;
  const tim = rkKetua?.tim;

  return (
    <SectionCard contentClassName="p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-3">
              <StatusBadge status={proyek.status} />
              <span className="text-xs text-muted-foreground font-mono">
                {proyek.code}
              </span>
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">
              {proyek.name}
            </h2>
            {proyek.description && (
              <p className="text-sm text-muted-foreground mb-4">
                {proyek.description}
              </p>
            )}
            <div className="flex flex-wrap gap-6 text-sm">
              {proyek.pic && (
                <div className="flex items-center gap-2">
                  <AvatarInitials name={proyek.pic.namaLengkap} size="sm" />
                  <div>
                    <p className="text-xs text-muted-foreground">PIC</p>
                    <p className="font-medium text-foreground">
                      {proyek.pic.namaLengkap}
                    </p>
                  </div>
                </div>
              )}
              {tim && (
                <div>
                  <p className="text-xs text-muted-foreground">Tim</p>
                  <p className="font-medium text-foreground">{tim.name}</p>
                </div>
              )}
              {rkKetua && (
                <div>
                  <p className="text-xs text-muted-foreground">RK Ketua</p>
                  <p className="font-medium text-foreground">
                    {rkKetua.code} - {rkKetua.name}
                  </p>
                </div>
              )}
              {ikiJpt && (
                <div>
                  <p className="text-xs text-muted-foreground">IKI JPT</p>
                  <p className="font-medium text-foreground">
                    {ikiJpt.code} - {ikiJpt.name}
                  </p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-6 mt-4 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Tanggal Mulai</p>
                <p className="font-medium text-foreground">
                  {formatDate(proyek.startDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Tanggal Selesai</p>
                <p className="font-medium text-foreground">
                  {formatDate(proyek.endDate)}
                </p>
              </div>
            </div>
          </div>
          {!readOnly && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={onEdit}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="border-destructive/40 text-crimson-700 dark:text-feedback-danger hover:bg-error-bg"
                onClick={onDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus
              </Button>
            </div>
          )}
        </div>
    </SectionCard>
  );
}
