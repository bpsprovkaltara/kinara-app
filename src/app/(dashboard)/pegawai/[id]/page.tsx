"use client";

/**
 * Modul: Halaman: /pegawai/[id]
 * Tanggung jawab: Orchestrator — memegang state, query, mutasi, dan handler.
 * Blok JSX besar diekstrak ke sub-komponen di src/presentation/components/pegawai/.
 */

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/presentation/components/ui/tabs";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/presentation/components/ui/breadcrumb";
import { Button } from "@/presentation/components/ui/button";
import { Loader2, AlertTriangle, ArrowLeft } from "lucide-react";
import {
  usePegawai,
  usePegawaiList,
  useUpdatePegawai,
  useDeletePegawai,
} from "@/presentation/hooks/use-pegawai";
import { useUnitKerjaList } from "@/presentation/hooks/use-unit-kerja";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updatePegawaiSchema, type UpdatePegawaiFormInput } from "@/shared/validations/pegawai.validation";
import { SubmitHandler } from "react-hook-form";

import { PegawaiHeroCard } from "@/presentation/components/pegawai/pegawai-hero-card";
import { PegawaiStatsCards } from "@/presentation/components/pegawai/pegawai-stats-cards";
import { PegawaiInfoTab } from "@/presentation/components/pegawai/pegawai-info-tab";
import { PegawaiKepegawaianTab } from "@/presentation/components/pegawai/pegawai-kepegawaian-tab";
import { PegawaiDeleteDialog } from "@/presentation/components/pegawai/pegawai-delete-dialog";
import { PegawaiEditForm } from "@/presentation/components/pegawai/pegawai-edit-form";

export default function PegawaiDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<UpdatePegawaiFormInput>({
    resolver: zodResolver(updatePegawaiSchema),
    defaultValues: {
      nip: "",
      nipBps: "",
      namaLengkap: "",
      nomorHp: "+62",
      jabatan: "",
      jenisJabatan: "" as any,
      golongan: "",
      eselon: "",
      unitKerjaId: "",
      atasanId: "",
      tanggalMasuk: "",
      status: "AKTIF" as any,
      role: "PEGAWAI" as any,
      foto: "",
    },
  });

  const watchJenisJabatan = watch("jenisJabatan");

  // Queries
  const { data: pegawaiRes, isLoading, isError } = usePegawai(id);
  const { data: unitKerjaData } = useUnitKerjaList();
  const { data: listData } = usePegawaiList({ status: "AKTIF", limit: "100" });

  const unitKerjaList = unitKerjaData?.data || [];
  const pegawaiList = listData?.data || [];

  // Mutations
  const updateMutation = useUpdatePegawai();
  const deleteMutation = useDeletePegawai();

  const pegawai = pegawaiRes?.data;

  function openEdit() {
    if (!pegawai) return;
    reset({
      nip: pegawai.nip,
      nipBps: pegawai.nipBps || "",
      namaLengkap: pegawai.namaLengkap,
      nomorHp: pegawai.nomorHp || "+62",
      jabatan: pegawai.jabatan,
      jenisJabatan: pegawai.jenisJabatan as any,
      golongan: pegawai.golongan,
      eselon: pegawai.eselon || "",
      unitKerjaId: pegawai.unitKerjaId,
      atasanId: pegawai.atasanId || "",
      tanggalMasuk: pegawai.tanggalMasuk
        ? (typeof pegawai.tanggalMasuk === 'string'
            ? pegawai.tanggalMasuk.split("T")[0]
            : new Date(pegawai.tanggalMasuk).toISOString().split("T")[0])
        : "",
      status: pegawai.status as any,
      role: (pegawai.role as any) || "PEGAWAI",
      foto: pegawai.foto || "",
    });
    setFormError("");
    setEditOpen(true);
  }

  const handleUpdate: SubmitHandler<UpdatePegawaiFormInput> = (values) => {
    setFormError("");
    const validatedData = updatePegawaiSchema.parse(values);
    updateMutation.mutate(
      {
        id,
        ...validatedData,
        nipBps: validatedData.nipBps || undefined,
        nomorHp: validatedData.nomorHp || undefined,
        eselon: validatedData.eselon || undefined,
        atasanId: validatedData.atasanId || undefined,
        foto: validatedData.foto || undefined,
      },
      {
        onSuccess: () => setEditOpen(false),
        onError: (err: any) =>
          setFormError(err.message || "Gagal mengubah pegawai"),
      },
    );
  };

  async function handleDelete() {
    try {
      await deleteMutation.mutateAsync(id);
      router.push("/pegawai");
    } catch {
      // Error ditangani oleh state mutasi (deleteMutation.isError)
    }
  }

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
          onDelete={() => setDeleteOpen(true)}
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

        <PegawaiDeleteDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          onConfirm={handleDelete}
          isPending={deleteMutation.isPending}
          isError={deleteMutation.isError}
          namaLengkap={pegawai.namaLengkap}
        />

        <PegawaiEditForm
          open={editOpen}
          onOpenChange={setEditOpen}
          onSubmit={handleSubmit(handleUpdate)}
          register={register}
          control={control}
          errors={errors}
          watchJenisJabatan={watchJenisJabatan}
          setValue={setValue}
          unitKerjaList={unitKerjaList}
          pegawaiList={pegawaiList}
          currentPegawaiId={id}
          nipReadOnly={pegawai.nip}
          isPending={updateMutation.isPending}
          formError={formError}
        />
      </div>
    </>
  );
}
