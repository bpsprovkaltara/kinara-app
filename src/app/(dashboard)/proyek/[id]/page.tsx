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
import {
  Loader2,
  AlertTriangle,
  ArrowLeft,
  ClipboardList,
  Paperclip,
} from "lucide-react";
import { format } from "date-fns";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import {
  useProyek,
  useUpdateProyek,
  useDeleteProyek,
} from "@/presentation/hooks/use-proyek";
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
  const [assignTaskMode, setAssignTaskMode] = useState<"single" | "bulk">("bulk");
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

  // Kegiatan CRUD states
  const [kegiatanCreateOpen, setKegiatanCreateOpen] = useState(false);
  const [kegiatanEditOpen, setKegiatanEditOpen] = useState(false);
  const [kegiatanDeleteOpen, setKegiatanDeleteOpen] = useState(false);
  const [selectedKegiatan, setSelectedKegiatan] = useState<any>(null);
  const [expandedKegiatanId, setExpandedKegiatanId] = useState<string | null>(null);
  const [kegiatanForm, setKegiatanForm] = useState({ code: "", name: "", description: "", lokasi: "", output: "", metode: "", catatan: "", startDate: "", endDate: "" });

  // Queries
  const { data: proyekRes, isLoading, isError } = useProyek(id);
  const { data: pegawaiRes } = usePegawaiList();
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
    return (
      <>
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
          <p className="text-sm text-navy-500">Memuat data proyek...</p>
        </div>
      </>
    );
  }

  // --- Error ---
  if (isError || !proyek) {
    return (
      <>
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
      </>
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
          onEdit={openEdit}
          onDelete={() => setDeleteOpen(true)}
        />

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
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

          {/* Anggota Proyek Tab */}
          <TabsContent value="anggota" className="space-y-4">
            <ProyekAnggotaTab
              anggotaProyekList={anggotaProyekList}
              onAddMember={() => setAddMemberOpen(true)}
              onRemoveMember={handleRemoveMember}
              removeMemberIsPending={removeMemberMutation.isPending}
            />
          </TabsContent>

          {/* RK Anggota Tab */}
          <TabsContent value="rk-anggota" className="space-y-4">
            <ProyekRkAnggotaTab
              rkAnggotaList={rkAnggotaList}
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
            <ProyekBahanPanel proyekId={id} />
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
                      {picPegawaiList.map((p: any) => (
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
                    {teamPegawaiList.map((p: any) => (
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

        {/* ==================== KEGIATAN DIALOGS ==================== */}
        {/* Create Kegiatan */}
        <Dialog open={kegiatanCreateOpen} onOpenChange={setKegiatanCreateOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle>Tambah Kegiatan</DialogTitle>
              <DialogDescription>Tambahkan kegiatan baru untuk proyek ini.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div>
                <Label>Nama Kegiatan <span className="text-red-500">*</span></Label>
                <Input className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.name} onChange={(e) => setKegiatanForm((f) => ({ ...f, name: e.target.value }))} placeholder="Nama kegiatan" />
              </div>
              <div>
                <Label>Deskripsi</Label>
                <textarea rows={2} className="w-full px-4 py-2.5 mt-1 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 outline-none resize-none focus:border-ring focus:ring-1 focus:ring-ring transition-all" value={kegiatanForm.description} onChange={(e) => setKegiatanForm((f) => ({ ...f, description: e.target.value }))} placeholder="Deskripsi singkat" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Lokasi</Label>
                  <Input className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.lokasi} onChange={(e) => setKegiatanForm((f) => ({ ...f, lokasi: e.target.value }))} />
                </div>
                <div>
                  <Label>Output</Label>
                  <Input className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.output} onChange={(e) => setKegiatanForm((f) => ({ ...f, output: e.target.value }))} />
                </div>
              </div>
              <div>
                <Label>Metode</Label>
                <Input className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.metode} onChange={(e) => setKegiatanForm((f) => ({ ...f, metode: e.target.value }))} />
              </div>
              <div>
                <Label>Catatan</Label>
                <textarea rows={2} className="w-full px-4 py-2.5 mt-1 rounded-xl border border-warm-200 text-sm outline-none resize-none" value={kegiatanForm.catatan} onChange={(e) => setKegiatanForm((f) => ({ ...f, catatan: e.target.value }))} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Mulai</Label>
                  <Input type="date" className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.startDate} onChange={(e) => setKegiatanForm((f) => ({ ...f, startDate: e.target.value }))} />
                </div>
                <div>
                  <Label>Selesai</Label>
                  <Input type="date" className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.endDate} onChange={(e) => setKegiatanForm((f) => ({ ...f, endDate: e.target.value }))} />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setKegiatanCreateOpen(false)}>Batal</Button>
              <Button onClick={handleCreateKegiatan} disabled={!kegiatanForm.name || createKegiatanMutation.isPending}>
                {createKegiatanMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Tambah
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Kegiatan */}
        <Dialog open={kegiatanEditOpen} onOpenChange={setKegiatanEditOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle>Edit Kegiatan</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div>
                <Label>Nama Kegiatan</Label>
                <Input className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.name} onChange={(e) => setKegiatanForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <Label>Deskripsi</Label>
                <textarea rows={2} className="w-full px-4 py-2.5 mt-1 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 outline-none resize-none focus:border-ring focus:ring-1 focus:ring-ring transition-all" value={kegiatanForm.description} onChange={(e) => setKegiatanForm((f) => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Lokasi</Label>
                  <Input className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.lokasi} onChange={(e) => setKegiatanForm((f) => ({ ...f, lokasi: e.target.value }))} />
                </div>
                <div>
                  <Label>Output</Label>
                  <Input className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.output} onChange={(e) => setKegiatanForm((f) => ({ ...f, output: e.target.value }))} />
                </div>
              </div>
              <div>
                <Label>Metode</Label>
                <Input className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.metode} onChange={(e) => setKegiatanForm((f) => ({ ...f, metode: e.target.value }))} />
              </div>
              <div>
                <Label>Catatan</Label>
                <textarea rows={2} className="w-full px-4 py-2.5 mt-1 rounded-xl border border-warm-200 text-sm outline-none resize-none" value={kegiatanForm.catatan} onChange={(e) => setKegiatanForm((f) => ({ ...f, catatan: e.target.value }))} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Mulai</Label>
                  <Input type="date" className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.startDate} onChange={(e) => setKegiatanForm((f) => ({ ...f, startDate: e.target.value }))} />
                </div>
                <div>
                  <Label>Selesai</Label>
                  <Input type="date" className="rounded-xl border-warm-200 mt-1" value={kegiatanForm.endDate} onChange={(e) => setKegiatanForm((f) => ({ ...f, endDate: e.target.value }))} />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setKegiatanEditOpen(false)}>Batal</Button>
              <Button onClick={handleUpdateKegiatan} disabled={!kegiatanForm.name || updateKegiatanMutation.isPending}>
                {updateKegiatanMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Kegiatan */}
        <Dialog open={kegiatanDeleteOpen} onOpenChange={setKegiatanDeleteOpen}>
          <DialogContent className="sm:max-w-sm rounded-2xl">
            <DialogHeader>
              <DialogTitle>Hapus Kegiatan</DialogTitle>
              <DialogDescription>
                Hapus &ldquo;{selectedKegiatan?.name}&rdquo;? Semua aktivitas di dalam kegiatan ini akan ikut dihapus.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setKegiatanDeleteOpen(false)}>Batal</Button>
              <Button variant="destructive" onClick={handleDeleteKegiatan} disabled={deleteKegiatanMutation.isPending}>
                {deleteKegiatanMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
