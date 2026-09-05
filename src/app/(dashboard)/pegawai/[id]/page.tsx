/**
 * Modul: Halaman: /pegawai/[id]
 * Tanggung jawab: Server Component — resolve data awal via composition root,
 * oper sebagai props ke komponen klien. Data awal halaman TIDAK lagi lewat
 * useQuery (migrasi 016 Task 7); React Query hanya untuk mutasi klien.
 */

import { redirect } from "next/navigation";
import Link from "next/link";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { isAdminOrHR } from "@/application/policies/role-policy";
import {
  resolveGetPegawaiUseCase,
  resolveListPegawaiUseCase,
} from "@/application/composition/pegawai";
import { getMenaraSyncStatus } from "@/application/composition/menara-sync";
import type { PegawaiData } from "@/presentation/hooks/use-pegawai";
import type { Pegawai } from "@/core/entities/Pegawai";
import { Button } from "@/presentation/components/ui/button";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { PegawaiDetailClient } from "@/presentation/components/pegawai/pegawai-detail-client";

/** Bentuk identik respons API lama: tanggal jadi string ISO (kontrak hook/DTO). */
function toPegawaiDTO(entity: Pegawai): PegawaiData {
  return JSON.parse(JSON.stringify(entity.toJSON())) as PegawaiData;
}

export default async function PegawaiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  const getUseCase = resolveGetPegawaiUseCase();
  const getResult = await getUseCase.execute({ id });

  // Kegagalan akses maupun data hilang tidak membedakan pesan — jangan bocorkan
  // eksistensi record ke viewer yang tak berhak (paritas perilaku route API).
  const pegawaiEntity =
    getResult.ok && isAdminOrHR(session) ? getResult.value.pegawai : null;
  if (!pegawaiEntity) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <AlertTriangle className="h-8 w-8 text-red-400 mb-3" />
        <p className="text-sm text-red-600 mb-4">Pegawai tidak ditemukan</p>
        <Button variant="outline" asChild>
          <Link href="/pegawai">
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Daftar
          </Link>
        </Button>
      </div>
    );
  }

  // Data awal paralel: dropdown atasan (hanya relevan saat readOnly Menara)
  // dan status sync untuk memilih mode edit.
  const [listResult, syncStatus] = await Promise.all([
    resolveListPegawaiUseCase().execute({
      filters: { status: "AKTIF", limit: 100 },
    }),
    getMenaraSyncStatus(),
  ]);

  const pegawaiList = (listResult.ok ? listResult.value.data : []).map(toPegawaiDTO);

  return (
    <PegawaiDetailClient
      pegawai={toPegawaiDTO(pegawaiEntity)}
      pegawaiList={pegawaiList}
      menaraReadOnly={syncStatus.readOnly === true}
    />
  );
}
