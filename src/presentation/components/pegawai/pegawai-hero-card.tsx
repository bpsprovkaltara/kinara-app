"use client";

/**
 * Kartu hero identitas pegawai: avatar, nama, jabatan, NIP, kontak, tombol aksi.
 */

import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import { StatusBadge } from "./pegawai-detail.helpers";
import type { PegawaiData } from "@/presentation/hooks/use-pegawai";

interface PegawaiHeroCardProps {
  /** Data pegawai yang ditampilkan. */
  pegawai: PegawaiData;
  /** Callback saat tombol Edit diklik. */
  onEdit: () => void;
  /** Callback saat tombol Hapus diklik. */
  onDelete: () => void;
}

/**
 * Hero card bagian atas halaman detail pegawai.
 * Menampilkan avatar, nama, status, kontak, dan tombol Edit/Hapus.
 */
export function PegawaiHeroCard({ pegawai, onEdit, onDelete }: PegawaiHeroCardProps) {
  return (
    <Card className="border-warm-200">
      <CardContent className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex-1">
            <div className="flex items-start gap-4 mb-4">
              <AvatarInitials name={pegawai.namaLengkap} size="lg" />
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="text-xl font-bold text-navy-900">
                    {pegawai.namaLengkap}
                  </h2>
                  <StatusBadge status={pegawai.status} />
                </div>
                <p className="text-sm text-navy-500 mb-1">
                  {pegawai.jabatan}
                </p>
                <p className="text-xs text-navy-400 font-mono">
                  NIP: {pegawai.nip}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-6 text-sm">
              <div>
                <p className="text-xs text-navy-400">Email</p>
                <p className="font-medium text-navy-800">
                  {pegawai.user?.email || "-"}
                </p>
              </div>
              {pegawai.nomorHp && (
                <div>
                  <p className="text-xs text-navy-400">Nomor HP</p>
                  <p className="font-medium text-navy-800">
                    {pegawai.nomorHp}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-navy-400">Unit Kerja</p>
                <p className="font-medium text-navy-800">
                  {pegawai.unitKerja?.name || "-"}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onEdit}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-red-200 text-red-600 hover:bg-red-50"
              onClick={onDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
