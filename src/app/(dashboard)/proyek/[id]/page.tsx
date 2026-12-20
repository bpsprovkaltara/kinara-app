"use client";


/**
 * Modul: Halaman: /proyek/[id]
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { AddMemberDialog } from "@/presentation/components/shared/add-member-dialog";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { PageSkeleton } from "@/presentation/components/shared/page-skeleton";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Tabs,
  TabsContent,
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
import {
  AlertTriangle,
  ArrowLeft,
  ClipboardList,
  Paperclip,
} from "lucide-react";
import {
  useProyek,
  useUpdateProyek,
  useDeleteProyek,
} from "@/presentation/hooks/use-proyek";
import { useSession } from "next-auth/react";
import { canAccessPegawai, isAuditor } from "@/application/policies/role-policy";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";
import { useAnggotaTimList } from "@/presentation/hooks/use-tim";
import {
  useRKAnggotaList,
  useCreateRKAnggota,
  useUpdateRKAnggota,
  useDeleteRKAnggota,
} from "@/presentation/hooks/use-rk-anggota";
import {
  useKegiatanList,
  useCreateKegiatan,
  useUpdateKegiatan,
  useDeleteKegiatan,
} from "@/presentation/hooks/use-kegiatan";
import { AssignTaskDialog } from "@/presentation/components/proyek/assign-task-dialog";
import { ProyekBahanPanel } from "@/presentation/components/proyek/proyek-bahan-panel";
import { ProyekDetailHeader } from "@/presentation/components/proyek/proyek-detail-header";
import { ProyekAnggotaTab } from "@/presentation/components/proyek/proyek-anggota-tab";
import { ProyekRkAnggotaTab } from "@/presentation/components/proyek/proyek-rk-anggota-tab";
import { ProyekKegiatanTab } from "@/presentation/components/proyek/proyek-kegiatan-tab";
import { ProyekDetailEditDialog } from "@/presentation/components/proyek/proyek-detail-edit-dialog";
import { ProyekDetailDeleteDialog } from "@/presentation/components/proyek/proyek-detail-delete-dialog";
import { ProyekRkCreateDialog } from "@/presentation/components/proyek/proyek-rk-create-dialog";
import { ProyekRkEditDialog } from "@/presentation/components/proyek/proyek-rk-edit-dialog";
import { ProyekRkDeleteDialog } from "@/presentation/components/proyek/proyek-rk-delete-dialog";
import { ProyekKegiatanCreateDialog, type KegiatanFormState } from "@/presentation/components/proyek/proyek-kegiatan-create-dialog";
import { ProyekKegiatanEditDialog } from "@/presentation/components/proyek/proyek-kegiatan-edit-dialog";
import { ProyekKegiatanDeleteDialog } from "@/presentation/components/proyek/proyek-kegiatan-delete-dialog";
import { type RKFormState } from "@/presentation/components/proyek/proyek-rk-create-dialog";

// --- Edit form schema ---
const updateProyekSchema = z.object({
  name: z.string().min(1, "Nama proyek wajib diisi").max(500),
  description: z.string().max(2000).optional(),
  picId: z.string().min(1, "PIC wajib dipilih"),
  status: z.enum(["DRAFT", "BERJALAN", "SELESAI", "DIBATALKAN"]),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type UpdateFormValues = z.infer<typeof updateProyekSchema>;

export default function ProyekDetailPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params.id as string;

  const tabFromUrl = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState("anggota");

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);

  // Auto-open add member dialog when navigated with ?tab=anggota
  useEffect(() => {
    if (tabFromUrl === "anggota") {
      setActiveTab("anggota");
      if (!readOnly) setAddMemberOpen(true);
    }
  }, [tabFromUrl, readOnly]);

  // Assign Task states
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);
  const [assignTaskMode, setAssignTaskMode] = useState<"single" | "bulk">("bulk");
  const [assignTaskRKId, setAssignTaskRKId] = useState<string | undefined>(undefined);

  // RK Anggota CRUD states
  const [createRKOpen, setCreateRKOpen] = useState(false);
  const [editRKOpen, setEditRKOpen] = useState(false);
  const [deleteRKOpen, setDeleteRKOpen] = useState(false);
  const [selectedRK, setSelectedRK] = useState<any>(null);
  const [rkForm, setRKForm] = useState<RKFormState>({
    pegawaiId: "",
    code: "",
    name: "",
    description: "",
    status: "DRAFT",
  });

  // Kegiatan CRUD states
  const [kegiatanCreateOpen, setKegiatanCreateOpen] = useState(false);
  const [kegiatanEditOpen, setKegiatanEditOpen] = useState(false);
  const [kegiatanDeleteOpen, setKegiatanDeleteOpen] = useState(false);
  const [selectedKegiatan, setSelectedKegiatan] = useState<any>(null);
  const [expandedKegiatanId, setExpandedKegiatanId] = useState<string | null>(null);
  const [kegiatanForm, setKegiatanForm] = useState({ code: "", name: "", description: "", lokasi: "", output: "", metode: "", catatan: "", startDate: "", endDate: "" });

  // Queries
  const { data: proyekRes, isLoading, isError } = useProyek(id);
  const { data: pegawaiRes } = usePegawaiList({}, { enabled: !readOnly && canAccessPegawai(session) });
  const { data: rkAnggotaRes } = useRKAnggotaList({ proyekId: id });
  const { data: kegiatanRes } = useKegiatanList({ proyekId: id });

  // Derive timId early so we can call hooks unconditionally (Rules of Hooks)
  const timId = proyekRes?.data?.rkKetua?.tim?.id ?? "";
  const { data: anggotaTimRes } = useAnggotaTimList(timId);

  // Mutations
  const updateMutation = useUpdateProyek();
  const deleteMutation = useDeleteProyek();
  const createRKMutation = useCreateRKAnggota();
  const updateRKMutation = useUpdateRKAnggota();
  const deleteRKMutation = useDeleteRKAnggota();
  const createKegiatanMutation = useCreateKegiatan();
  const updateKegiatanMutation = useUpdateKegiatan();
  const deleteKegiatanMutation = useDeleteKegiatan();
  const addMemberMutation = { isPending: false, mutateAsync: async (_: any) => {} };
  const removeMemberMutation = { isPending: false, mutateAsync: async (_: any) => {} };

  const proyek = proyekRes?.data;
  const pegawaiList = pegawaiRes?.data ?? [];
  const rkAnggotaList = rkAnggotaRes?.data ?? [];
  const kegiatanList = kegiatanRes?.data ?? [];
  const anggotaProyekList: any[] = [];
  const anggotaTimList = anggotaTimRes?.data ?? [];

  // Derive pegawai list from team members (accessible to all roles)
  // Falls back to admin pegawai list for PIC selector if available
  const teamPegawaiList = anggotaTimList.map((a: any) => ({
    id: a.pegawai?.id || a.pegawaiId,
    nip: a.pegawai?.nip || "",
    namaLengkap: a.pegawai?.namaLengkap || "?",
    jabatan: a.pegawai?.jabatan || "",
  }));
  const picPegawaiList = pegawaiList.length > 0 ? pegawaiList : teamPegawaiList;

  // --- Edit Form ---
  const editForm = useForm<UpdateFormValues>({
    resolver: zodResolver(updateProyekSchema),
  });

  function openEdit() {
    if (!proyek) return;
    editForm.reset({
      name: proyek.name,
      description: proyek.description || "",
      picId: proyek.picId,
      status: proyek.status as UpdateFormValues["status"],
      startDate: proyek.startDate ? proyek.startDate.split("T")[0] : "",
      endDate: proyek.endDate ? proyek.endDate.split("T")[0] : "",
    });
    setEditOpen(true);
  }

  const handleUpdate = editForm.handleSubmit(async (values) => {
    try {
      await updateMutation.mutateAsync({
        id,
        ...values,
        description: values.description || undefined,
        startDate: values.startDate || undefined,
        endDate: values.endDate || undefined,
      });
      setEditOpen(false);
    } catch {
      // Error handled by mutation state
    }
  });

  async function handleDelete() {
    try {
      await deleteMutation.mutateAsync(id);
      router.push("/proyek");
    } catch {
      // Error handled by mutation state
    }
  }

  // Kegiatan handlers
  async function handleCreateKegiatan() {
    if (!kegiatanForm.name) return;
    try {
      await createKegiatanMutation.mutateAsync({
        proyekId: id,
        code: kegiatanForm.code || undefined,
        name: kegiatanForm.name,
        description: kegiatanForm.description || undefined,
        startDate: kegiatanForm.startDate || null,
        endDate: kegiatanForm.endDate || null,
      } as any);
      setKegiatanCreateOpen(false);
      setKegiatanForm({ code: "", name: "", description: "", lokasi: "", output: "", metode: "", catatan: "", startDate: "", endDate: "" });
    } catch {}
  }

  async function handleUpdateKegiatan() {
    if (!selectedKegiatan) return;
    try {
      await updateKegiatanMutation.mutateAsync({
        id: selectedKegiatan.id,
        name: kegiatanForm.name,
        description: kegiatanForm.description || undefined,
        startDate: kegiatanForm.startDate || null,
        endDate: kegiatanForm.endDate || null,
      } as any);
      setKegiatanEditOpen(false);
    } catch {}
  }

  async function handleDeleteKegiatan() {
    if (!selectedKegiatan) return;
    try {
      await deleteKegiatanMutation.mutateAsync(selectedKegiatan.id);
      setKegiatanDeleteOpen(false);
      if (expandedKegiatanId === selectedKegiatan.id) setExpandedKegiatanId(null);
    } catch {}
  }

  // Assign Task handlers
  function handleAssignTaskBulk() {
    setAssignTaskMode("bulk");
    setAssignTaskRKId(undefined);
    setAssignTaskOpen(true);
  }

  function handleAssignTaskIndividual(rkAnggotaId: string) {
    setAssignTaskMode("single");
    setAssignTaskRKId(rkAnggotaId);
    setAssignTaskOpen(true);
  }

  // RK Anggota handlers
  function handleCreateRK() {
    setRKForm({
      pegawaiId: "",
      code: "",
      name: "",
      description: "",
      status: "DRAFT",
    });
    setCreateRKOpen(true);
  }

  function handleEditRK(rk: any) {
    setSelectedRK(rk);
    setRKForm({
      pegawaiId: rk.pegawaiId || "",
      code: rk.code || "",
      name: rk.name || "",
      description: rk.description || "",
      status: rk.status || "DRAFT",
    });
    setEditRKOpen(true);
  }

  function handleDeleteRK(rk: any) {
    setSelectedRK(rk);
    setDeleteRKOpen(true);
  }

  async function submitCreateRK() {
    if (!rkForm.pegawaiId || !rkForm.code || !rkForm.name) return;
    try {
      const { pegawaiId, ...rest } = rkForm as any;
      await createRKMutation.mutateAsync({
        proyekId: id,
        ...rest,
        pegawaiIds: [pegawaiId],
      });
      setCreateRKOpen(false);
    } catch (error) {
      console.error("Failed to create RK Anggota:", error);
    }
  }

  async function submitEditRK() {
    if (!selectedRK || !rkForm.code || !rkForm.name) return;
    try {
      await updateRKMutation.mutateAsync({
        id: selectedRK.id,
        ...rkForm,
      });
      setEditRKOpen(false);
    } catch (error) {
      console.error("Failed to update RK Anggota:", error);
    }
  }

  async function submitDeleteRK() {
    if (!selectedRK) return;
    try {
      await deleteRKMutation.mutateAsync(selectedRK.id);
      setDeleteRKOpen(false);
    } catch (error) {
      console.error("Failed to delete RK Anggota:", error);
    }
  }

  // --- Loading ---
  if (isLoading) {
    return <PageSkeleton variant="detail" />;
  }

  // --- Error ---
  if (isError || !proyek) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Proyek tidak ditemukan"
        description="Proyek mungkin sudah dihapus atau Anda tidak memiliki akses."
        className="py-12"
        action={
          <Button variant="outline" asChild>
            <Link href="/proyek">
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Daftar
            </Link>
          </Button>
        }
      />
    );
  }

  // Eligible pegawai = team members not yet in project
  // Derive from anggotaTimList (accessible to all roles, unlike admin-only pegawai API)
  const anggotaProyekPegawaiIds = anggotaProyekList.map((a: any) => a.pegawaiId);
  const eligiblePegawai = anggotaTimList
    .filter((a: any) => !anggotaProyekPegawaiIds.includes(a.pegawaiId))
    .map((a: any) => ({
      id: a.pegawai?.id || a.pegawaiId,
      nip: a.pegawai?.nip || "",
      namaLengkap: a.pegawai?.namaLengkap || "?",
      jabatan: a.pegawai?.jabatan || "",
    }));

  // Map anggota proyek to the format expected by AddMemberDialog
  const currentMembersForDialog = anggotaProyekList.map((a: any) => ({
    id: a.id,
    pegawai: {
      id: a.pegawaiId,
      namaLengkap: a.pegawai?.namaLengkap || "?",
    },
    isKetua: a.role === "PIC",
  }));

  async function handleAddMembers(members: { pegawaiId: string; isKetua: boolean }[]) {
    for (const member of members) {
      await addMemberMutation.mutateAsync({ proyekId: id, pegawaiId: member.pegawaiId });
    }
  }

  async function handleRemoveMember(anggotaId: string) {
    try {
      await removeMemberMutation.mutateAsync({ proyekId: id, anggotaId });
    } catch {
      // Error handled by mutation state
    }
  }

  return (
    <>
      <div className="space-y-6">
        {/* Breadcrumb */}
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/proyek">Proyek</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{proyek.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        {/* Project Header */}
        <ProyekDetailHeader
          proyek={proyek}
          readOnly={readOnly}
          onEdit={openEdit}
          onDelete={() => setDeleteOpen(true)}
        />

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          {/* Wadah gulir agar daftar tab tidak melebarkan halaman di layar sempit (390px). */}
          <div className="max-w-full overflow-x-auto">
          <TabsList>
            <TabsTrigger value="anggota">Anggota Proyek</TabsTrigger>
            <TabsTrigger value="rk-anggota">RK Anggota</TabsTrigger>
            <TabsTrigger value="kegiatan">
              <ClipboardList className="h-3.5 w-3.5 mr-1.5" />
              Kegiatan
            </TabsTrigger>
            <TabsTrigger value="bahan">
              <Paperclip className="h-3.5 w-3.5 mr-1.5" />
              Bahan
            </TabsTrigger>
          </TabsList>
          </div>

          {/* Anggota Proyek Tab */}
          <TabsContent value="anggota" className="space-y-4">
            <ProyekAnggotaTab
              anggotaProyekList={anggotaProyekList}
              readOnly={readOnly}
              onAddMember={() => setAddMemberOpen(true)}
              onRemoveMember={handleRemoveMember}
              removeMemberIsPending={removeMemberMutation.isPending}
            />
          </TabsContent>

          {/* RK Anggota Tab */}
          <TabsContent value="rk-anggota" className="space-y-4">
            <ProyekRkAnggotaTab
              rkAnggotaList={rkAnggotaList}
              readOnly={readOnly}
              onCreateRK={handleCreateRK}
              onEditRK={handleEditRK}
              onDeleteRK={handleDeleteRK}
              onAssignTaskBulk={handleAssignTaskBulk}
              onAssignTaskIndividual={handleAssignTaskIndividual}
            />
          </TabsContent>

          {/* Kegiatan Tab */}
          <TabsContent value="kegiatan" className="space-y-4">
            <ProyekKegiatanTab
              kegiatanList={kegiatanList}
              rkAnggotaList={rkAnggotaList}
              expandedKegiatanId={expandedKegiatanId}
              readOnly={readOnly}
              onToggleExpand={(kegiatanId) => setExpandedKegiatanId(expandedKegiatanId === kegiatanId ? null : kegiatanId)}
              onCreateKegiatan={() => { setKegiatanForm({ code: "", name: "", description: "", lokasi: "", output: "", metode: "", catatan: "", startDate: "", endDate: "" }); setKegiatanCreateOpen(true); }}
              onEditKegiatan={(keg) => {
                setSelectedKegiatan(keg);
                setKegiatanForm({
                  code: keg.code ?? "",
                  name: keg.name,
                  description: keg.description ?? "",
                  lokasi: keg.lokasi ?? "",
                  output: keg.output ?? "",
                  metode: keg.metode ?? "",
                  catatan: keg.catatan ?? "",
                  startDate: keg.startDate ? keg.startDate.split("T")[0] : "",
                  endDate: keg.endDate ? keg.endDate.split("T")[0] : "",
                });
                setKegiatanEditOpen(true);
              }}
              onDeleteKegiatan={(keg) => { setSelectedKegiatan(keg); setKegiatanDeleteOpen(true); }}
            />
          </TabsContent>

          <TabsContent value="bahan" className="space-y-4">
            <ProyekBahanPanel proyekId={id} readOnly={readOnly} />
          </TabsContent>

        </Tabs>

        {/* ==================== EDIT DIALOG ==================== */}
        <ProyekDetailEditDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          proyekCode={proyek.code}
          onSubmit={handleUpdate}
          register={editForm.register}
          watch={editForm.watch}
          setValue={editForm.setValue}
          errors={editForm.formState.errors}
          picPegawaiList={picPegawaiList}
          isPending={updateMutation.isPending}
          isError={updateMutation.isError}
        />

        {/* ==================== DELETE DIALOG ==================== */}
        <ProyekDetailDeleteDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          namaProyek={proyek.name}
          onConfirm={handleDelete}
          isPending={deleteMutation.isPending}
          isError={deleteMutation.isError}
        />

        {/* ==================== CREATE RK ANGGOTA DIALOG ==================== */}
        <ProyekRkCreateDialog
          open={createRKOpen}
          onOpenChange={setCreateRKOpen}
          rkForm={rkForm}
          setRKForm={setRKForm}
          teamPegawaiList={teamPegawaiList}
          onSubmit={submitCreateRK}
          isPending={createRKMutation.isPending}
        />

        {/* ==================== EDIT RK ANGGOTA DIALOG ==================== */}
        <ProyekRkEditDialog
          open={editRKOpen}
          onOpenChange={setEditRKOpen}
          selectedRKCode={selectedRK?.code}
          rkForm={rkForm}
          setRKForm={setRKForm}
          onSubmit={submitEditRK}
          isPending={updateRKMutation.isPending}
        />

        {/* ==================== DELETE RK ANGGOTA DIALOG ==================== */}
        <ProyekRkDeleteDialog
          open={deleteRKOpen}
          onOpenChange={setDeleteRKOpen}
          namaRK={selectedRK?.name}
          onConfirm={submitDeleteRK}
          isPending={deleteRKMutation.isPending}
        />

        {/* ==================== ADD MEMBER DIALOG ==================== */}
        <AddMemberDialog
          open={addMemberOpen}
          onOpenChange={setAddMemberOpen}
          title="Tambah Anggota Proyek"
          entityName={proyek.name}
          currentMembers={currentMembersForDialog}
          availablePegawai={eligiblePegawai}
          onAddMembers={handleAddMembers}
          onRemoveMember={async (anggotaId) => {
            await handleRemoveMember(anggotaId);
          }}
          showRoleFeatures={false}
          emptyMessage="Semua anggota tim sudah ditambahkan ke proyek ini, atau belum ada anggota di tim terkait."
          isLoading={addMemberMutation.isPending}
        />

        {/* ==================== ASSIGN TASK DIALOG ==================== */}
        <AssignTaskDialog
          open={assignTaskOpen}
          onOpenChange={setAssignTaskOpen}
          mode={assignTaskMode}
          rkAnggotaList={rkAnggotaList}
          selectedRKAnggotaId={assignTaskRKId}
        />

        {/* ==================== KEGIATAN DIALOGS ==================== */}
        {/* Create Kegiatan */}
        <ProyekKegiatanCreateDialog
          open={kegiatanCreateOpen}
          onOpenChange={setKegiatanCreateOpen}
          kegiatanForm={kegiatanForm}
          setKegiatanForm={setKegiatanForm}
          onSubmit={handleCreateKegiatan}
          isPending={createKegiatanMutation.isPending}
        />

        {/* Edit Kegiatan */}
        <ProyekKegiatanEditDialog
          open={kegiatanEditOpen}
          onOpenChange={setKegiatanEditOpen}
          kegiatanForm={kegiatanForm}
          setKegiatanForm={setKegiatanForm}
          onSubmit={handleUpdateKegiatan}
          isPending={updateKegiatanMutation.isPending}
        />

        {/* Delete Kegiatan */}
        <ProyekKegiatanDeleteDialog
          open={kegiatanDeleteOpen}
          onOpenChange={setKegiatanDeleteOpen}
          namaKegiatan={selectedKegiatan?.name}
          onConfirm={handleDeleteKegiatan}
          isPending={deleteKegiatanMutation.isPending}
        />
      </div>
    </>
  );
}
