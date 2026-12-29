"use client";

/**
 * Modul: Komponen: kegiatan-expanded-row.tsx
 * Tanggung jawab: Baris ekspansi kegiatan — tampilkan RK Anggota yang ditugaskan
 * dan daftar aktivitas beserta aksinya (tambah/edit/hapus).
 * Komponen ini mandiri: punya state, mutation, dan 4 dialog sendiri.
 */

import { useState } from "react";
import { UserPlus, Loader2, Activity, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { ClampedText } from "@/presentation/components/shared/clamped-text";
import { ListTable } from "@/presentation/components/shared/list-table";
import { DateField } from "@/presentation/components/shared/date-field";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import {
  useKegiatanRKAnggotaList,
  useAssignRKAnggota as useAssignRKAnggotaToKegiatan,
} from "@/presentation/hooks/use-kegiatan";
import {
  useAktivitasList,
  useCreateAktivitas,
  useUpdateAktivitas,
  useDeleteAktivitas,
} from "@/presentation/hooks/use-aktivitas";

/** Props untuk KegiatanExpandedRow */
interface KegiatanExpandedRowProps {
  kegiatan: any;
  readOnly?: boolean;
  rkAnggotaList: any[];
}

/**
 * Baris ekspansi kegiatan di tabel tab Kegiatan.
 * Menampilkan daftar RK Anggota yang ditugaskan dan aktivitas terkait.
 * Termasuk dialog assign RKA, tambah/edit/hapus aktivitas.
 */
export function KegiatanExpandedRow({
  kegiatan,
  readOnly = false,
  rkAnggotaList,
}: KegiatanExpandedRowProps) {
  const { data: krgaRes } = useKegiatanRKAnggotaList(kegiatan.id);
  const { data: aktivitasRes } = useAktivitasList({ kegiatanId: kegiatan.id, limit: 50 });
  const assignMutation = useAssignRKAnggotaToKegiatan();
  const createAktivitasMutation = useCreateAktivitas();
  const updateAktivitasMutation = useUpdateAktivitas();
  const deleteAktivitasMutation = useDeleteAktivitas();

  const krgaList = krgaRes?.data ?? [];
  const aktivitasList = aktivitasRes?.data ?? [];

  const [addAktivitasOpen, setAddAktivitasOpen] = useState(false);
  const [editAktivitasOpen, setEditAktivitasOpen] = useState(false);
  const [deleteAktivitasOpen, setDeleteAktivitasOpen] = useState(false);
  const [selectedAkt, setSelectedAkt] = useState<any>(null);
  const [aktForm, setAktForm] = useState({
    rkAnggotaId: "",
    name: "",
    status: "TODO",
    dueDate: "",
    output: "",
  });
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignRKId, setAssignRKId] = useState("");

  const unassignedRKAnggota = rkAnggotaList.filter(
    (rk) => !krgaList.some((k: any) => k.rkAnggotaId === rk.id),
  );

  async function handleAddAktivitas() {
    if (!aktForm.rkAnggotaId || !aktForm.name) return;
    try {
      await createAktivitasMutation.mutateAsync({
        rkAnggotaId: aktForm.rkAnggotaId,
        name: aktForm.name,
        status: aktForm.status as any,
        dueDate: aktForm.dueDate || undefined,
        output: (aktForm.output as any) || undefined,
      });
      setAddAktivitasOpen(false);
      setAktForm({ rkAnggotaId: "", name: "", status: "TODO", dueDate: "", output: "" });
    } catch {}
  }

  async function handleEditAktivitas() {
    if (!selectedAkt) return;
    try {
      await updateAktivitasMutation.mutateAsync({
        id: selectedAkt.id,
        name: aktForm.name,
        status: aktForm.status as any,
        dueDate: aktForm.dueDate === '' ? null : aktForm.dueDate || undefined,
        output: aktForm.output === '' ? null : (aktForm.output as any) || undefined,
      });
      setEditAktivitasOpen(false);
    } catch {}
  }

  async function handleDeleteAktivitas() {
    if (!selectedAkt) return;
    try {
      await deleteAktivitasMutation.mutateAsync(selectedAkt.id);
      setDeleteAktivitasOpen(false);
    } catch {}
  }

  async function handleAssignRKAnggota() {
    if (!assignRKId) return;
    try {
      await assignMutation.mutateAsync({ kegiatanId: kegiatan.id, rkAnggotaIds: [assignRKId] });
      setAssignOpen(false);
      setAssignRKId("");
    } catch {}
  }

  const statusColors: Record<string, string> = {
    TODO: "bg-muted text-foreground",
    IN_PROGRESS: "bg-info-bg text-info",
    DONE: "bg-success-bg text-success",
    BLOCKED: "bg-error-bg text-destructive",
  };

  return (
    <div className="bg-muted/30 border-t border-border-subtle px-6 py-4 space-y-4">
      {/* Assign RKAnggota section */}
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          RK Anggota Ditugaskan ({krgaList.length})
        </p>
        {!readOnly && unassignedRKAnggota.length > 0 && (
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setAssignOpen(true)}>
            <UserPlus className="h-3 w-3 mr-1" /> Tugaskan RKA
          </Button>
        )}
      </div>
      {krgaList.length === 0 ? (
        <p className="text-xs text-muted-foreground">Belum ada RK Anggota ditugaskan. Tugaskan dulu untuk bisa menambah aktivitas.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {krgaList.map((k: any) => {
            const rka = rkAnggotaList.find((r) => r.id === k.rkAnggotaId);
            return (
              <span key={k.id} className="text-xs bg-card border border-border rounded-lg px-2.5 py-1 text-foreground">
                {rka?.name ?? k.rkAnggotaId.slice(0, 8)}
              </span>
            );
          })}
        </div>
      )}

      {/* Aktivitas section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Aktivitas ({aktivitasList.length})
          </p>
          {!readOnly && krgaList.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => {
                setAktForm({ rkAnggotaId: krgaList[0]?.rkAnggotaId ?? krgaList[0]?.id ?? "", name: "", status: "TODO", dueDate: "", output: "" });
                setAddAktivitasOpen(true);
              }}
            >
              <Activity className="h-3 w-3 mr-1" /> Tambah Aktivitas
            </Button>
          )}
        </div>
        {aktivitasList.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada aktivitas.</p>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden bg-card">
            <ListTable>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="text-muted-foreground text-xs px-3 py-2">Aktivitas</TableHead>
                  <TableHead className="text-muted-foreground text-xs px-3 py-2">Status</TableHead>
                  <TableHead className="text-muted-foreground text-xs px-3 py-2">Pelaksana</TableHead>
                  <TableHead className="text-muted-foreground text-xs px-3 py-2">Target</TableHead>
                  <TableHead className="text-muted-foreground text-xs px-3 py-2">Tenggat</TableHead>
                  <TableHead className="text-muted-foreground text-xs px-3 py-2 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {aktivitasList.map((akt: any) => {
                  const krga = krgaList.find((k: any) => (k.rkAnggotaId ?? k.id) === akt.rkAnggotaId);
                  const rka = rkAnggotaList.find((r) => r.id === krga?.rkAnggotaId);
                  return (
                    <TableRow key={akt.id} className="hover:bg-muted/30">
                      <TableCell className="px-3 py-2.5">
                        <ClampedText className="min-w-48" textClassName="text-sm font-medium text-foreground">{akt.name}</ClampedText>
                        {akt.code && <p className="text-xs font-mono text-muted-foreground">{akt.code}</p>}
                      </TableCell>
                      <TableCell data-label="Status" className="px-3 py-2.5">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[akt.status] ?? "bg-muted text-muted-foreground"}`}>
                          {akt.status}
                        </span>
                      </TableCell>
                      <TableCell data-label="Pelaksana" className="px-3 py-2.5 text-xs text-muted-foreground">
                        {akt.rkAnggota?.rkAnggota?.anggota?.[0]?.pegawai?.namaLengkap ?? rka?.name ?? "-"}
                      </TableCell>
                      <TableCell data-label="Target" className="px-3 py-2.5 text-xs text-muted-foreground">
                        {akt.jumlahTarget ? `${Number(akt.jumlahTarget)} ${akt.satuanTarget ?? ""}` : "-"}
                      </TableCell>
                      <TableCell data-label="Tenggat" className="px-3 py-2.5 text-xs text-muted-foreground">
                        {akt.dueDate ? new Date(akt.dueDate).toLocaleDateString("id-ID") : "-"}
                      </TableCell>
                      <TableCell className="px-3 py-2.5 text-right">
                        {!readOnly && (
                          <div className="flex justify-end">
                          <Button
                            variant="ghost" size="sm" className="h-7 w-7 p-0"
                            aria-label={`Edit aktivitas ${akt.name}`}
                            onClick={() => {
                              setSelectedAkt(akt);
                              setAktForm({
                                rkAnggotaId: akt.rkAnggotaId,
                                name: akt.name,
                                status: akt.status,
                                dueDate: akt.dueDate ? akt.dueDate.split("T")[0] : "",
                                output: akt.output ?? "",
                              });
                              setEditAktivitasOpen(true);
                            }}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-error-bg"
                            aria-label={`Hapus aktivitas ${akt.name}`}
                            onClick={() => { setSelectedAkt(akt); setDeleteAktivitasOpen(true); }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </ListTable>
          </div>
        )}
      </div>

      {/* Assign RKAnggota Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Tugaskan RK Anggota</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label>RK Anggota</Label>
            <Select value={assignRKId} onValueChange={setAssignRKId}>
              <SelectTrigger className="rounded-xl border-border">
                <SelectValue placeholder="Pilih RK Anggota" />
              </SelectTrigger>
              <SelectContent>
                {unassignedRKAnggota.map((rka: any) => (
                  <SelectItem key={rka.id} value={rka.id}>
                    {rka.name} ({rka.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAssignOpen(false)}>Batal</Button>
            <Button onClick={handleAssignRKAnggota} disabled={!assignRKId || assignMutation.isPending}>
              {assignMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Tugaskan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Aktivitas Dialog */}
      <Dialog open={addAktivitasOpen} onOpenChange={setAddAktivitasOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Tambah Aktivitas</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>RK Anggota <span className="text-destructive">*</span></Label>
              <Select value={aktForm.rkAnggotaId} onValueChange={(v) => setAktForm((f) => ({ ...f, rkAnggotaId: v }))}>
                <SelectTrigger className="rounded-xl border-border mt-1">
                  <SelectValue placeholder="Pilih RK Anggota" />
                </SelectTrigger>
                <SelectContent>
                  {krgaList.map((k: any) => {
                    const rka = rkAnggotaList.find((r) => r.id === k.rkAnggotaId);
                    return (
                      <SelectItem key={k.id} value={k.id}>
                        {rka?.name ?? k.id.slice(0, 8)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Nama Aktivitas <span className="text-destructive">*</span></Label>
              <Input
                className="rounded-xl border-border mt-1"
                value={aktForm.name}
                onChange={(e) => setAktForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Nama aktivitas"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Output</Label>
                <Select value={aktForm.output} onValueChange={(v) => setAktForm((f) => ({ ...f, output: v }))}>
                  <SelectTrigger className="rounded-xl border-border mt-1">
                    <SelectValue placeholder="Pilih Jenis" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LAPORAN">Laporan</SelectItem>
                    <SelectItem value="PRESENTASI">Presentasi</SelectItem>
                    <SelectItem value="RAPAT_KOORDINASI">Rapat / Koordinasi</SelectItem>
                    <SelectItem value="DOKUMEN_ADMINISTRASI">Dokumen / Administrasi</SelectItem>
                    <SelectItem value="PENGAWASAN_LAPANGAN">Pengawasan Lapangan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DateField
                id="tambah-aktivitas-tenggat"
                label="Tenggat"
                value={aktForm.dueDate}
                onChange={(v) => setAktForm((f) => ({ ...f, dueDate: v }))}
                className="space-y-1"
                triggerClassName="rounded-xl"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddAktivitasOpen(false)}>Batal</Button>
            <Button onClick={handleAddAktivitas} disabled={!aktForm.name || !aktForm.rkAnggotaId || createAktivitasMutation.isPending}>
              {createAktivitasMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Tambah
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Aktivitas Dialog */}
      <Dialog open={editAktivitasOpen} onOpenChange={setEditAktivitasOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Edit Aktivitas</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Nama Aktivitas</Label>
              <Input className="rounded-xl border-border mt-1" value={aktForm.name} onChange={(e) => setAktForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Status</Label>
                <Select value={aktForm.status} onValueChange={(v) => setAktForm((f) => ({ ...f, status: v }))}>
                  <SelectTrigger className="rounded-xl border-border mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODO">Todo</SelectItem>
                    <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                    <SelectItem value="DONE">Done</SelectItem>
                    <SelectItem value="BLOCKED">Blocked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DateField
                id="ubah-aktivitas-tenggat"
                label="Tenggat"
                value={aktForm.dueDate}
                onChange={(v) => setAktForm((f) => ({ ...f, dueDate: v }))}
                className="space-y-1"
                triggerClassName="rounded-xl"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditAktivitasOpen(false)}>Batal</Button>
            <Button onClick={handleEditAktivitas} disabled={!aktForm.name || updateAktivitasMutation.isPending}>
              {updateAktivitasMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Aktivitas Dialog */}
      <Dialog open={deleteAktivitasOpen} onOpenChange={setDeleteAktivitasOpen}>
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Hapus Aktivitas</DialogTitle>
            <DialogDescription>Hapus &ldquo;{selectedAkt?.name}&rdquo;? Tindakan ini tidak bisa dibatalkan.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteAktivitasOpen(false)}>Batal</Button>
            <Button variant="destructive" onClick={handleDeleteAktivitas} disabled={deleteAktivitasMutation.isPending}>
              {deleteAktivitasMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
