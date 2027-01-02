"use client";

/**
 * Modul: Halaman: /pegawai/[id]
 * Tanggung jawab: Orchestrator — memegang state, query, mutasi, dan handler.
 * Blok JSX besar diekstrak ke sub-komponen di src/presentation/components/pegawai/.
 */

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useSession } from "next-auth/react";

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
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { PageSkeleton } from "@/presentation/components/shared/page-skeleton";
import { EmptyState } from "@/presentation/components/shared/empty-state";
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
import { PegawaiInfoTab } from "@/presentation/components/pegawai/pegawai-info-tab";
import { PegawaiKepegawaianTab } from "@/presentation/components/pegawai/pegawai-kepegawaian-tab";
import { PegawaiEditForm } from "@/presentation/components/pegawai/pegawai-edit-form";
import { EditPegawaiModal } from "@/presentation/components/pegawai/edit-pegawai-modal";
import { isSuperAdminRole } from "@/shared/constants/role.constants";
import { PegawaiSkpTab } from "@/presentation/components/pegawai/pegawai-skp-tab";
import { isSkpBelumDibuka, useSkpPegawai, useTahunSkp } from "@/presentation/hooks/use-skp-saya";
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

  const { data: session } = useSession();

  // Queries
  const { data: pegawaiRes, isLoading, isError } = usePegawai(id);
  const { data: syncResponse } = useMenaraSyncStatus(true);
  const { data: listData } = usePegawaiList({ status: "AKTIF", limit: "100" });

  const tahunSkp = useTahunSkp();
  const skpQuery = useSkpPegawai(id, tahunSkp.tahun);
  const skpDibuka = !isSkpBelumDibuka(skpQuery.error);

  const pegawaiList = listData?.data || [];

  // Mutations
  const updateMutation = useUpdatePegawai();

  const pegawai = pegawaiRes?.data;
  // Akun Super Admin hanya dikelola Super Admin (ditegakkan server).
  const canManage = !isSuperAdminRole(pegawai?.role) || isSuperAdminRole(session?.user?.pegawai?.role);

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
    return <PageSkeleton variant="detail" />;
  }

  // --- Error ---
  if (isError || !pegawai) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Pegawai tidak ditemukan"
        description="Data pegawai tidak tersedia atau gagal dimuat."
        className="py-12"
        action={
          <Button variant="outline" asChild>
            <Link href="/pegawai">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Kembali ke Daftar
            </Link>
          </Button>
        }
      />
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
          onEdit={canManage ? openEdit : undefined}
        />

        {/* Tabs */}
        <Tabs defaultValue="info">
          <TabsList>
            <TabsTrigger value="info">Informasi</TabsTrigger>
            <TabsTrigger value="kepegawaian">Kepegawaian</TabsTrigger>
            {skpDibuka && <TabsTrigger value="skp">SKP</TabsTrigger>}
          </TabsList>

          <PegawaiInfoTab pegawai={pegawai} />
          <PegawaiKepegawaianTab pegawai={pegawai} />
          {skpDibuka && <PegawaiSkpTab tahunSkp={tahunSkp} query={skpQuery} />}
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
