"use client";

/**
 * Modul: Komponen klien: detail pegawai (/pegawai/[id])
 * Tanggung jawab: Interaksi halaman detail (edit form/modal + mutasi update).
 * Data awal (pegawai, list atasan, readOnly Menara) datang sebagai props dari
 * Server Component — bukan useQuery — sesuai arsitektur migrasi 016.
 */

import { useState } from "react";
import Link from "next/link";

import { Tabs, TabsList, TabsTrigger } from "@/presentation/components/ui/tabs";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/presentation/components/ui/breadcrumb";
import { useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  menaraReadOnlyUpdatePegawaiSchema,
  type MenaraReadOnlyUpdatePegawaiInput,
} from "@/shared/validations/pegawai.validation";
import { useUpdatePegawai, type PegawaiData } from "@/presentation/hooks/use-pegawai";

import { PegawaiHeroCard } from "@/presentation/components/pegawai/pegawai-hero-card";
import { PegawaiStatsCards } from "@/presentation/components/pegawai/pegawai-stats-cards";
import { PegawaiInfoTab } from "@/presentation/components/pegawai/pegawai-info-tab";
import { PegawaiKepegawaianTab } from "@/presentation/components/pegawai/pegawai-kepegawaian-tab";
import { PegawaiEditForm } from "@/presentation/components/pegawai/pegawai-edit-form";
import { EditPegawaiModal } from "@/presentation/components/pegawai/edit-pegawai-modal";

interface PegawaiDetailClientProps {
  pegawai: PegawaiData;
  /** Daftar pegawai aktif untuk dropdown atasan (readOnly Menara). */
  pegawaiList: PegawaiData[];
  /** Flag readOnly dari status sync Menara, diresolve di server. */
  menaraReadOnly: boolean;
}

export function PegawaiDetailClient({
  pegawai,
  pegawaiList,
  menaraReadOnly,
}: PegawaiDetailClientProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [formError, setFormError] = useState("");

  const {
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<MenaraReadOnlyUpdatePegawaiInput>({
    resolver: zodResolver(menaraReadOnlyUpdatePegawaiSchema),
    defaultValues: {
      atasanId: null,
      role: "PEGAWAI",
    },
  });

  // Mutasi tetap React Query — kebutuhan klien sejati (optimistic UI, invalidasi cache).
  const updateMutation = useUpdatePegawai();

  function openEdit() {
    if (!pegawai) return;
    reset({
      atasanId: pegawai.atasanId || null,
      role: (pegawai.role as MenaraReadOnlyUpdatePegawaiInput["role"]) || "PEGAWAI",
    });
    setFormError("");
    setEditOpen(true);
  }

  const handleUpdate: SubmitHandler<MenaraReadOnlyUpdatePegawaiInput> = (values) => {
    setFormError("");
    const validatedData = menaraReadOnlyUpdatePegawaiSchema.parse(values);
    updateMutation.mutate(
      {
        id: pegawai.id,
        ...validatedData,
      },
      {
        onSuccess: () => setEditOpen(false),
        onError: (err: any) =>
          setFormError(err.message || "Gagal mengubah pegawai"),
      },
    );
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/pegawai">Pegawai</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{pegawai.namaLengkap}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <PegawaiHeroCard pegawai={pegawai} onEdit={openEdit} />

      <PegawaiStatsCards pegawai={pegawai} />

      {/* Tabs */}
      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Informasi</TabsTrigger>
          <TabsTrigger value="kepegawaian">Kepegawaian</TabsTrigger>
        </TabsList>

        <PegawaiInfoTab pegawai={pegawai} />
        <PegawaiKepegawaianTab pegawai={pegawai} />
      </Tabs>

      {menaraReadOnly ? (
        <PegawaiEditForm
          open={editOpen}
          onOpenChange={setEditOpen}
          onSubmit={handleSubmit(handleUpdate)}
          control={control}
          errors={errors}
          pegawaiList={pegawaiList}
          currentPegawaiId={pegawai.id}
          isPending={updateMutation.isPending}
          formError={formError}
        />
      ) : (
        <EditPegawaiModal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          pegawai={pegawai}
        />
      )}
    </div>
  );
}
