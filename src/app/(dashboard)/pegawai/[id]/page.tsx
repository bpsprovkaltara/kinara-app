"use client";

/**
 * Modul: Halaman: /pegawai/[id]
 * Tanggung jawab: Orchestrator — memegang state, query, mutasi, dan handler.
 * Blok JSX besar diekstrak ke sub-komponen di src/presentation/components/pegawai/.
 */

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/presentation/components/registry-ui/tabs";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/presentation/components/registry-ui/breadcrumb";
import { Button } from "@/presentation/components/registry-ui/button";
import { Loader2, AlertTriangle, ArrowLeft } from "lucide-react";
import {
  usePegawai,
  usePegawaiList,
  useUpdatePegawai,
} from "@/presentation/hooks/use-pegawai";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { menaraReadOnlyUpdatePegawaiSchema, type MenaraReadOnlyUpdatePegawaiInput } from "@/shared/validations/pegawai.validation";
import { SubmitHandler } from "react-hook-form";

import { PegawaiHeroCard } from "@/presentation/components/pegawai/pegawai-hero-card";
import { PegawaiStatsCards } from "@/presentation/components/pegawai/pegawai-stats-cards";
import { PegawaiInfoTab } from "@/presentation/components/pegawai/pegawai-info-tab";
import { PegawaiKepegawaianTab } from "@/presentation/components/pegawai/pegawai-kepegawaian-tab";
import { PegawaiEditForm } from "@/presentation/components/pegawai/pegawai-edit-form";
import { EditPegawaiModal } from "@/presentation/components/pegawai/edit-pegawai-modal";
import { useMenaraSyncStatus } from "@/presentation/hooks/use-menara-sync";

export default function PegawaiDetailPage() {
  const params = useParams();
  const id = params.id as string;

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

  // Queries
  const { data: pegawaiRes, isLoading, isError } = usePegawai(id);
  const { data: syncResponse } = useMenaraSyncStatus(true);
  const { data: listData } = usePegawaiList({ status: "AKTIF", limit: "100" });

  const pegawaiList = listData?.data || [];

  // Mutations
  const updateMutation = useUpdatePegawai();

  const pegawai = pegawaiRes?.data;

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
        id,
        ...validatedData,
      },
      {
        onSuccess: () => setEditOpen(false),
        onError: (err: any) =>
          setFormError(err.message || "Gagal mengubah pegawai"),
      },
    );
  };

  // --- Loading ---
  if (isLoading) {
    return (
      <>
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
          <p className="text-sm text-navy-500">Memuat data pegawai...</p>
        </div>
      </>
    );
  }

  // --- Error ---
  if (isError || !pegawai) {
    return (
      <>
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
      </>
    );
  }

  return (
    <>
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

        <PegawaiHeroCard
          pegawai={pegawai}
          onEdit={openEdit}
        />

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

        {syncResponse?.data?.readOnly === true ? (
          <PegawaiEditForm
            open={editOpen}
            onOpenChange={setEditOpen}
            onSubmit={handleSubmit(handleUpdate)}
            control={control}
            errors={errors}
            pegawaiList={pegawaiList}
            currentPegawaiId={id}
            isPending={updateMutation.isPending}
            formError={formError}
          />
        ) : syncResponse?.data?.readOnly === false ? (
          <EditPegawaiModal isOpen={editOpen} onClose={() => setEditOpen(false)} pegawai={pegawai} />
        ) : null}
      </div>
    </>
  );
}
