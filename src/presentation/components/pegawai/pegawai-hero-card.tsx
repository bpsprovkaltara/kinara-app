"use client";

/**
 * Kartu hero identitas pegawai: avatar, nama, jabatan, NIP, kontak, tombol aksi.
 */

import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Card, CardContent } from "@/presentation/components/registry-ui/card";
import { Button } from "@/presentation/components/registry-ui/button";
import { Pencil } from "lucide-react";
import { StatusBadge } from "./pegawai-detail.helpers";
import { JENIS_JABATAN_LABELS, calculateMasaKerja } from "./pegawai-detail.helpers";
import type { PegawaiData } from "@/presentation/hooks/use-pegawai";

interface PegawaiHeroCardProps {
  /** Data pegawai yang ditampilkan. */
  pegawai: PegawaiData;
  /** Callback saat tombol Edit diklik; kosong bila aktor tidak boleh mengubah pegawai ini. */
  onEdit?: () => void;
}

/**
 * Hero card bagian atas halaman detail pegawai.
 * Menampilkan avatar, nama, status, kontak, dan tombol Edit/Hapus.
 */
export function PegawaiHeroCard({ pegawai, onEdit }: PegawaiHeroCardProps) {
  return (
    <Card variant="surface">
      <CardContent className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex-1">
            <div className="flex items-start gap-4 mb-4">
              <AvatarInitials name={pegawai.namaLengkap} size="lg" />
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="text-xl font-bold text-content-primary">
                    {pegawai.namaLengkap}
                  </h2>
                  <StatusBadge status={pegawai.status} />
                </div>
                <p className="text-sm text-content-secondary mb-1">
                  {pegawai.jabatan}
                </p>
                <p className="text-xs text-content-secondary font-mono">
                  NIP: {pegawai.nip}
                </p>
                {pegawai.menaraPegawaiId && (
                  <p className="mt-1 text-xs text-content-secondary">Sumber: Menara</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
              <div>
                <p className="text-xs text-content-secondary">Email</p>
                <p className="font-medium text-content-primary">
                  {pegawai.email || "-"}
                </p>
              </div>
              {pegawai.nomorHp && (
                <div>
                  <p className="text-xs text-content-secondary">Nomor HP</p>
                  <p className="font-medium text-content-primary">
                    {pegawai.nomorHp}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-content-secondary">Unit Kerja</p>
                <p className="font-medium text-content-primary">
                  {pegawai.unitKerja?.name || "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-content-secondary">Golongan</p>
                <p className="font-medium text-content-primary">{pegawai.golongan}</p>
              </div>
              <div>
                <p className="text-xs text-content-secondary">Jenis Jabatan</p>
                <p className="font-medium text-content-primary">
                  {JENIS_JABATAN_LABELS[pegawai.jenisJabatan] || pegawai.jenisJabatan}
                </p>
              </div>
              <div>
                <p className="text-xs text-content-secondary">Masa Kerja</p>
                <p className="font-medium text-content-primary">
                  {calculateMasaKerja(pegawai.tanggalMasuk)}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={onEdit}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
