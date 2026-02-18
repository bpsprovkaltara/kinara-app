"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { AddMemberDialog } from "@/presentation/components/shared/add-member-dialog";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/presentation/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/presentation/components/ui/breadcrumb";
import { Badge } from "@/presentation/components/ui/badge";
import {
  Users2,
  FileText,
  Pencil,
  Loader2,
  AlertTriangle,
  Trash2,
  FolderKanban,
  ArrowLeft,
  Target,
  UserPlus,
  ListTodo,
} from "lucide-react";
import { format } from "date-fns";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import {
  useProyek,
  useUpdateProyek,
  useDeleteProyek,
  useAnggotaProyekList,
  useAddAnggotaProyek,
  useRemoveAnggotaProyek,
} from "@/presentation/hooks/use-proyek";
import { usePegawaiList } from "@/presentation/hooks/use-pegawai";
import { useAnggotaTimList } from "@/presentation/hooks/use-tim";
import {
  useRKAnggotaList,
  useCreateRKAnggota,
  useUpdateRKAnggota,
  useDeleteRKAnggota,
} from "@/presentation/hooks/use-rk-anggota";
import { AssignTaskDialog } from "@/presentation/components/proyek/assign-task-dialog";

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

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function ProyekDetailPage() {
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
      setAddMemberOpen(true);
    }
  }, [tabFromUrl]);

  // Assign Task states
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);
  const [assignTaskMode, setAssignTaskMode] = useState<"individual" | "bulk">("bulk");
  const [assignTaskRKId, setAssignTaskRKId] = useState<string | undefined>(undefined);

  // RK Anggota CRUD states
  const [createRKOpen, setCreateRKOpen] = useState(false);
  const [editRKOpen, setEditRKOpen] = useState(false);
  const [deleteRKOpen, setDeleteRKOpen] = useState(false);
  const [selectedRK, setSelectedRK] = useState<any>(null);
  const [rkForm, setRKForm] = useState({
    pegawaiId: "",
    code: "",
    name: "",
    description: "",
    status: "DRAFT" as const,
  });

  // Queries
  const { data: proyekRes, isLoading, isError } = useProyek(id);
  const { data: pegawaiRes } = usePegawaiList();
  const { data: rkAnggotaRes } = useRKAnggotaList({ proyekId: id });
  const { data: anggotaProyekRes } = useAnggotaProyekList(id);

  // Derive timId early so we can call hooks unconditionally (Rules of Hooks)
  const timId = proyekRes?.data?.rkKetua?.tim?.id ?? "";
  const { data: anggotaTimRes } = useAnggotaTimList(timId);

  // Mutations
  const updateMutation = useUpdateProyek();
  const deleteMutation = useDeleteProyek();
  const createRKMutation = useCreateRKAnggota();
  const updateRKMutation = useUpdateRKAnggota();
  const deleteRKMutation = useDeleteRKAnggota();
  const addMemberMutation = useAddAnggotaProyek();
  const removeMemberMutation = useRemoveAnggotaProyek();

  const proyek = proyekRes?.data;
  const pegawaiList = pegawaiRes?.data ?? [];
  const rkAnggotaList = rkAnggotaRes?.data ?? [];
  const anggotaProyekList = anggotaProyekRes?.data ?? [];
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

  // Assign Task handlers
  function handleAssignTaskBulk() {
    setAssignTaskMode("bulk");
    setAssignTaskRKId(undefined);
    setAssignTaskOpen(true);
  }

  function handleAssignTaskIndividual(rkAnggotaId: string) {
    setAssignTaskMode("individual");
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
      await createRKMutation.mutateAsync({
        proyekId: id,
        ...rkForm,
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
    return (
      <AppShell title="Detail Proyek" description="">
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
          <p className="text-sm text-navy-500">Memuat data proyek...</p>
        </div>
      </AppShell>
    );
  }

  // --- Error ---
  if (isError || !proyek) {
    return (
      <AppShell title="Detail Proyek" description="">
        <div className="flex flex-col items-center justify-center py-24">
          <AlertTriangle className="h-8 w-8 text-red-400 mb-3" />
          <p className="text-sm text-red-600 mb-4">Proyek tidak ditemukan</p>
          <Button variant="outline" asChild>
            <Link href="/proyek">
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Daftar
            </Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const rkKetua = proyek.rkKetua;
  const ikiJpt = rkKetua?.ikiJpt;
  const tim = rkKetua?.tim;
  const rkAnggotaCount = proyek._count?.rkAnggota ?? 0;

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
    <AppShell title="Detail Proyek" description="">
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
        <Card className="border-warm-200">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <StatusBadge status={proyek.status} />
                  <span className="text-xs text-navy-400 font-mono">
                    {proyek.code}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-navy-900 mb-2">
                  {proyek.name}
                </h2>
                {proyek.description && (
                  <p className="text-sm text-navy-500 mb-4">
                    {proyek.description}
                  </p>
                )}
                <div className="flex flex-wrap gap-6 text-sm">
                  {proyek.pic && (
                    <div className="flex items-center gap-2">
                      <AvatarInitials name={proyek.pic.namaLengkap} size="sm" />
                      <div>
                        <p className="text-xs text-navy-400">PIC</p>
                        <p className="font-medium text-navy-800">
                          {proyek.pic.namaLengkap}
                        </p>
                      </div>
                    </div>
                  )}
                  {tim && (
                    <div>
                      <p className="text-xs text-navy-400">Tim</p>
                      <p className="font-medium text-navy-800">{tim.name}</p>
                    </div>
                  )}
                  {rkKetua && (
                    <div>
                      <p className="text-xs text-navy-400">RK Ketua</p>
                      <p className="font-medium text-navy-800">
                        {rkKetua.code} - {rkKetua.name}
                      </p>
                    </div>
                  )}
                  {ikiJpt && (
                    <div>
                      <p className="text-xs text-navy-400">IKI JPT</p>
                      <p className="font-medium text-navy-800">
                        {ikiJpt.code} - {ikiJpt.name}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-6 mt-4 text-sm">
                  <div>
                    <p className="text-xs text-navy-400">Tanggal Mulai</p>
                    <p className="font-medium text-navy-800">
                      {formatDate(proyek.startDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-navy-400">Tanggal Selesai</p>
                    <p className="font-medium text-navy-800">
                      {formatDate(proyek.endDate)}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={openEdit}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-red-200 text-red-600 hover:bg-red-50"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="anggota">Anggota Proyek</TabsTrigger>
            <TabsTrigger value="rk-anggota">RK Anggota</TabsTrigger>

          </TabsList>

          {/* Anggota Proyek Tab */}
          <TabsContent value="anggota" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-navy-500">
                {anggotaProyekList.length} anggota proyek
              </p>
              <Button onClick={() => setAddMemberOpen(true)} size="sm">
                <UserPlus className="h-4 w-4 mr-2" />
                Tambah Anggota
              </Button>
            </div>

            {anggotaProyekList.length === 0 ? (
              <Card className="border-warm-200">
                <EmptyState
                  icon={Users2}
                  title="Belum ada anggota proyek"
                  description="Tambahkan anggota tim ke dalam proyek ini."
                  action={
                    <Button
                      size="sm"
                      onClick={() => setAddMemberOpen(true)}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      Tambah Anggota
                    </Button>
                  }
                />
              </Card>
            ) : (
              <Card className="border-warm-200 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-warm-50 hover:bg-warm-50">
                      <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                        Pegawai
                      </TableHead>
                      <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                        Jabatan
                      </TableHead>
                      <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                        Role
                      </TableHead>
                      <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-right">
                        Aksi
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {anggotaProyekList.map((anggota: any) => (
                      <TableRow key={anggota.id} className="hover:bg-warm-50/50">
                        <TableCell className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <AvatarInitials
                              name={anggota.pegawai?.namaLengkap || "?"}
                              size="sm"
                            />
                            <div>
                              <p className="font-medium text-navy-900">
                                {anggota.pegawai?.namaLengkap}
                              </p>
                              <p className="text-xs text-navy-400">
                                {anggota.pegawai?.nip}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-3.5 text-sm text-navy-600">
                          {anggota.pegawai?.jabatan || "-"}
                        </TableCell>
                        <TableCell className="px-6 py-3.5">
                          <Badge
                            variant="outline"
                            className={
                              anggota.role === "PIC"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-navy-50 text-navy-600 border-navy-200"
                            }
                          >
                            {anggota.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-6 py-3.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleRemoveMember(anggota.id)}
                            disabled={removeMemberMutation.isPending}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>

          {/* RK Anggota Tab */}
          <TabsContent value="rk-anggota" className="space-y-4">
            <div className="flex justify-end gap-2">
              {rkAnggotaList.length > 0 && (
                <Button
                  onClick={handleAssignTaskBulk}
                  size="sm"
                  variant="outline"
                  className="border-navy-200 text-navy-700 hover:bg-navy-50"
                >
                  <ListTodo className="h-4 w-4 mr-2" />
                  Assign Task
                </Button>
              )}
              <Button onClick={handleCreateRK} size="sm">
                <FileText className="h-4 w-4 mr-2" />
                Tambah RK Anggota
              </Button>
            </div>
            {rkAnggotaList.length === 0 ? (
              <Card className="border-warm-200">
                <EmptyState
                  icon={FileText}
                  title="Belum ada RK Anggota"
                  description="Rencana Kinerja Anggota untuk proyek ini belum dibuat."
                />
              </Card>
            ) : (
              <Card className="border-warm-200 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-warm-50 hover:bg-warm-50">

                      <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                        Nama
                      </TableHead>
                      <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                        Pegawai
                      </TableHead>
                      <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                        Status
                      </TableHead>
                      <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-right">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rkAnggotaList.map((rk: any) => (
                      <TableRow key={rk.id} className="hover:bg-warm-50/50">
                        <TableCell className="px-6 py-3.5">
                          <p className="font-medium text-navy-900">{rk.name}</p>
                          <p className="font-mono text-xs text-navy-500 mt-0.5">{rk.code}</p>
                          {rk.description && (
                            <p className="text-xs text-navy-400 mt-0.5">
                              {rk.description}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-3.5">
                          {rk.pegawai ? (
                            <div className="flex items-center gap-2">
                              <AvatarInitials
                                name={rk.pegawai.namaLengkap}
                                size="sm"
                              />
                              <span className="text-sm text-navy-700">
                                {rk.pegawai.namaLengkap}
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm text-navy-400">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-6 py-3.5">
                          <StatusBadge status={rk.status} />
                        </TableCell>
                        <TableCell className="px-6 py-3.5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleAssignTaskIndividual(rk.id)}
                            className="mr-1 text-navy-600 hover:text-navy-800 hover:bg-navy-50"
                            title="Tambah Task"
                          >
                            <ListTodo className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditRK(rk)}
                            className="mr-1"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleDeleteRK(rk)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>


        </Tabs>

        {/* ==================== EDIT DIALOG ==================== */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Edit Proyek</DialogTitle>
              <DialogDescription>
                Ubah informasi proyek {proyek.code}.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUpdate} className="space-y-4 py-2">
              <div>
                <Label className="text-navy-700 mb-1.5">Nama Proyek</Label>
                <Input
                  placeholder="Nama proyek"
                  className="rounded-xl border-warm-200"
                  {...editForm.register("name")}
                />
                {editForm.formState.errors.name && (
                  <p className="text-xs text-red-500 mt-1">
                    {editForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
                <textarea
                  rows={3}
                  placeholder="Deskripsi singkat proyek"
                  className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                  {...editForm.register("description")}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Select
                    value={editForm.watch("status")}
                    onValueChange={(v) =>
                      editForm.setValue(
                        "status",
                        v as UpdateFormValues["status"],
                      )
                    }
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DRAFT">Draft</SelectItem>
                      <SelectItem value="BERJALAN">Berjalan</SelectItem>
                      <SelectItem value="SELESAI">Selesai</SelectItem>
                      <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">PIC</Label>
                  <Select
                    value={editForm.watch("picId")}
                    onValueChange={(v) => editForm.setValue("picId", v)}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih Pegawai" />
                    </SelectTrigger>
                    <SelectContent>
                      {picPegawaiList.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.namaLengkap} - {p.jabatan}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
                  <DatePicker
                    date={
                      editForm.watch("startDate")
                        ? new Date(editForm.watch("startDate")!)
                        : undefined
                    }
                    onSelect={(date) =>
                      editForm.setValue(
                        "startDate",
                        date ? format(date, "yyyy-MM-dd") : "",
                      )
                    }
                    className="rounded-xl border-warm-200"
                  />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Tanggal Selesai
                  </Label>
                  <DatePicker
                    date={
                      editForm.watch("endDate")
                        ? new Date(editForm.watch("endDate")!)
                        : undefined
                    }
                    onSelect={(date) =>
                      editForm.setValue(
                        "endDate",
                        date ? format(date, "yyyy-MM-dd") : "",
                      )
                    }
                    className="rounded-xl border-warm-200"
                  />
                </div>
              </div>

              {updateMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal mengubah proyek. Silakan coba lagi.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    "Simpan Perubahan"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* ==================== DELETE DIALOG ==================== */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-red-600">Hapus Proyek</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus proyek{" "}
                <strong>{proyek.name}</strong>? Semua RK Anggota, IKI Anggota,
                dan Task Item terkait juga akan terhapus.
              </DialogDescription>
            </DialogHeader>
            {deleteMutation.isError && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                Gagal menghapus proyek. Silakan coba lagi.
              </p>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Hapus Proyek"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ==================== CREATE RK ANGGOTA DIALOG ==================== */}
        <Dialog open={createRKOpen} onOpenChange={setCreateRKOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Tambah RK Anggota</DialogTitle>
              <DialogDescription>
                Buat Rencana Kinerja Anggota baru untuk proyek ini.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <Label className="text-navy-700 mb-1.5">Pegawai</Label>
                <Select
                  value={rkForm.pegawaiId}
                  onValueChange={(v) => setRKForm({ ...rkForm, pegawaiId: v })}
                >
                  <SelectTrigger className="rounded-xl border-warm-200">
                    <SelectValue placeholder="Pilih Pegawai" />
                  </SelectTrigger>
                  <SelectContent>
                    {teamPegawaiList.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.namaLengkap} - {p.jabatan}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Kode</Label>
                <Input
                  placeholder="RKA-001"
                  className="rounded-xl border-warm-200"
                  value={rkForm.code}
                  onChange={(e) =>
                    setRKForm({ ...rkForm, code: e.target.value })
                  }
                />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Nama</Label>
                <Input
                  placeholder="Nama RK Anggota"
                  className="rounded-xl border-warm-200"
                  value={rkForm.name}
                  onChange={(e) =>
                    setRKForm({ ...rkForm, name: e.target.value })
                  }
                />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
                <textarea
                  rows={3}
                  placeholder="Deskripsi (opsional)"
                  className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                  value={rkForm.description}
                  onChange={(e) =>
                    setRKForm({ ...rkForm, description: e.target.value })
                  }
                />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Status</Label>
                <Select
                  value={rkForm.status}
                  onValueChange={(v: any) =>
                    setRKForm({ ...rkForm, status: v })
                  }
                >
                  <SelectTrigger className="rounded-xl border-warm-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DRAFT">Draft</SelectItem>
                    <SelectItem value="DIAJUKAN">Diajukan</SelectItem>
                    <SelectItem value="DISETUJUI">Disetujui</SelectItem>
                    <SelectItem value="REVISI">Revisi</SelectItem>
                    <SelectItem value="FINAL">Final</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setCreateRKOpen(false)}>
                Batal
              </Button>
              <Button
                onClick={submitCreateRK}
                disabled={createRKMutation.isPending}
              >
                {createRKMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  "Simpan"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ==================== EDIT RK ANGGOTA DIALOG ==================== */}
        <Dialog open={editRKOpen} onOpenChange={setEditRKOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle>Edit RK Anggota</DialogTitle>
              <DialogDescription>
                Ubah informasi RK Anggota {selectedRK?.code}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <Label className="text-navy-700 mb-1.5">Kode</Label>
                <Input
                  placeholder="RKA-001"
                  className="rounded-xl border-warm-200"
                  value={rkForm.code}
                  onChange={(e) =>
                    setRKForm({ ...rkForm, code: e.target.value })
                  }
                />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Nama</Label>
                <Input
                  placeholder="Nama RK Anggota"
                  className="rounded-xl border-warm-200"
                  value={rkForm.name}
                  onChange={(e) =>
                    setRKForm({ ...rkForm, name: e.target.value })
                  }
                />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
                <textarea
                  rows={3}
                  placeholder="Deskripsi (opsional)"
                  className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
                  value={rkForm.description}
                  onChange={(e) =>
                    setRKForm({ ...rkForm, description: e.target.value })
                  }
                />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Status</Label>
                <Select
                  value={rkForm.status}
                  onValueChange={(v: any) =>
                    setRKForm({ ...rkForm, status: v })
                  }
                >
                  <SelectTrigger className="rounded-xl border-warm-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DRAFT">Draft</SelectItem>
                    <SelectItem value="DIAJUKAN">Diajukan</SelectItem>
                    <SelectItem value="DISETUJUI">Disetujui</SelectItem>
                    <SelectItem value="REVISI">Revisi</SelectItem>
                    <SelectItem value="FINAL">Final</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditRKOpen(false)}>
                Batal
              </Button>
              <Button
                onClick={submitEditRK}
                disabled={updateRKMutation.isPending}
              >
                {updateRKMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  "Simpan Perubahan"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ==================== DELETE RK ANGGOTA DIALOG ==================== */}
        <Dialog open={deleteRKOpen} onOpenChange={setDeleteRKOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-red-600">
                Hapus RK Anggota
              </DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus RK Anggota{" "}
                <strong>{selectedRK?.name}</strong>? Semua IKI Anggota dan Task
                Item terkait juga akan terhapus.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDeleteRKOpen(false)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={submitDeleteRK}
                disabled={deleteRKMutation.isPending}
              >
                {deleteRKMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Hapus"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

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
      </div>
    </AppShell>
  );
}
