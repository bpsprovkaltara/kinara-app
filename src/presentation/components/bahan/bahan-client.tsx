"use client";


/**
 * Modul: Komponen Klien: /bahan
 * Tanggung jawab: Interaksi tabel bahan (filter via searchParams URL) + dialog
 * mutasi; data awal diresolve Server Component (migrasi 016 Task 7).
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Paperclip, Plus, Link2, Pencil, Trash2, X } from "lucide-react";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import type { UploadedFileInfo } from "@/presentation/components/shared/file-dropzone";
import {
  BahanFormFields,
  type BahanFormState,
} from "@/presentation/components/bahan/bahan-form-fields";
import { normalizeTags } from "@/presentation/components/shared/tags-input";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { Button } from "@/presentation/components/ui/button";
import { Badge } from "@/presentation/components/ui/badge";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import {
  useCreateBahan,
  useUpdateBahan,
  useDeleteBahan,
  type BahanData,
  type BahanFilters,
} from "@/presentation/hooks/use-bahan";
import { useUploadFile } from "@/presentation/hooks/use-upload";
import { cn } from "@/shared/utils/cn";

export interface BahanClientProps {
  items: BahanData[];
  total: number;
  totalPages: number;
  /** Tag populer unit kerja (paritas useBahanTags lama). */
  tags: string[];
  unitKerjaId?: string;
  q?: string;
  tag?: string;
  scope?: BahanFilters["scope"];
  page: number;
}

const emptyForm: BahanFormState = {
  judul: "",
  deskripsi: "",
  url: "",
  tags: [],
  scope: "UNIT",
  faviconUrl: "",
};

function titleFromFileName(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

function bahanToFileInfo(b: BahanData): UploadedFileInfo | null {
  if (!b.filePath) return null;
  return {
    filePath: b.filePath,
    fileName: "Dokumen terlampir",
    mimeType: b.mimeType ?? undefined,
    sizeBytes: b.sizeBytes ?? undefined,
  };
}

function getEmptyStateContent(search: string, activeTag?: string) {
  if (search || activeTag) {
    return {
      title: "Tidak ada hasil",
      description: activeTag
        ? `Tidak ada bahan dengan tag "${activeTag}"${search ? ` untuk pencarian "${search}"` : ""}.`
        : `Tidak ada bahan yang cocok dengan "${search}".`,
    };
  }
  return {
    title: "Belum ada bahan",
    description: "Tambahkan tautan, dokumen, atau materi untuk dipakai lintas proyek.",
  };
}

/** URL /bahan dengan filter sebagai searchParams (halaman 1 tak membawa ?page). */
function buildBahanUrl(next: {
  q?: string;
  tag?: string;
  scope?: BahanFilters["scope"];
  page?: number;
}) {
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.tag) params.set("tag", next.tag);
  if (next.scope) params.set("scope", next.scope);
  if (next.page && next.page > 1) params.set("page", String(next.page));
  const qs = params.toString();
  return qs ? `/bahan?${qs}` : "/bahan";
}

export function BahanClient({
  items,
  total,
  totalPages,
  tags,
  unitKerjaId,
  q,
  tag,
  scope,
  page,
}: BahanClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState(q ?? "");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<BahanData | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [uploadedFile, setUploadedFile] = useState<UploadedFileInfo | null>(null);

  // Sinkronkan input saat q berubah dari luar (mis. klik tag mengosongkan pencarian).
  useEffect(() => {
    setSearch(q ?? "");
  }, [q]);

  // Pencarian teks didebounce lalu ditulis ke URL — data diresolve server.
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  useEffect(() => {
    if (debouncedSearch === (q ?? "")) return;
    router.push(buildBahanUrl({ q: debouncedSearch || undefined, tag, scope, page: 1 }));
  }, [debouncedSearch, q, tag, scope, router]);

  const createMutation = useCreateBahan();
  const updateMutation = useUpdateBahan();
  const deleteMutation = useDeleteBahan();
  const uploadMutation = useUploadFile();
  const popularTags = tags.slice(0, 10);
  const emptyState = getEmptyStateContent(q ?? "", tag);
  const currentUrl = buildBahanUrl({ q, tag, scope, page });

  function resetForm() {
    setForm(emptyForm);
    setUploadedFile(null);
  }

  function openCreate() {
    resetForm();
    setCreateOpen(true);
  }

  function openEdit(b: BahanData) {
    setSelected(b);
    setForm({
      judul: b.judul,
      deskripsi: b.deskripsi ?? "",
      url: b.url ?? "",
      tags: b.tags ?? [],
      scope: b.scope ?? "UNIT",
      faviconUrl: b.faviconUrl ?? "",
    });
    setUploadedFile(bahanToFileInfo(b));
    setEditOpen(true);
  }

  function openDelete(b: BahanData) {
    setSelected(b);
    setDeleteOpen(true);
  }

  function selectScope(s: BahanFilters["scope"]) {
    const url = buildBahanUrl({ q, tag, scope: s ?? undefined, page: 1 });
    // Klik scope aktif tidak mengubah apa pun (paritas perilaku lama).
    if (url !== currentUrl) router.push(url);
  }

  /** Klik tag populer: toggle + kosongkan pencarian teks (paritas lama). */
  function toggleTag(t: string) {
    const nextTag = tag === t ? undefined : t;
    router.push(
      buildBahanUrl({ q: nextTag ? undefined : q, tag: nextTag, scope, page: 1 }),
    );
  }

  /** Klik tag pada baris: pilih tag + kosongkan pencarian teks. */
  function selectTag(t: string) {
    if (tag === t) return;
    router.push(buildBahanUrl({ tag: t, scope, page: 1 }));
  }

  function changePage(p: number) {
    const url = buildBahanUrl({ q, tag, scope, page: p });
    if (url !== currentUrl) router.push(url);
  }

  async function handleFileUpload(file: File): Promise<UploadedFileInfo> {
    const result = await uploadMutation.mutateAsync(file);
    setUploadedFile(result);
    setForm((f) => ({
      ...f,
      judul: f.judul.trim() ? f.judul : titleFromFileName(result.fileName),
    }));
    return result;
  }

  async function handleCreate() {
    if (!unitKerjaId || !form.judul) return;
    await createMutation.mutateAsync({
      unitKerjaId,
      judul: form.judul,
      deskripsi: form.deskripsi || undefined,
      url: form.url || undefined,
      filePath: uploadedFile?.filePath,
      mimeType: uploadedFile?.mimeType,
      sizeBytes: uploadedFile?.sizeBytes,
      tags: normalizeTags(form.tags),
      scope: form.scope,
      faviconUrl: form.faviconUrl || undefined,
    });
    setCreateOpen(false);
    resetForm();
    router.refresh();
  }

  async function handleUpdate() {
    if (!selected || !form.judul) return;
    await updateMutation.mutateAsync({
      id: selected.id,
      judul: form.judul,
      deskripsi: form.deskripsi || null,
      url: form.url || null,
      filePath: uploadedFile?.filePath ?? null,
      mimeType: uploadedFile?.mimeType ?? null,
      sizeBytes: uploadedFile?.sizeBytes ?? null,
      tags: normalizeTags(form.tags),
      scope: form.scope,
      faviconUrl: form.faviconUrl || null,
    });
    setEditOpen(false);
    setSelected(null);
    resetForm();
    router.refresh();
  }

  async function handleDelete() {
    if (!selected) return;
    await deleteMutation.mutateAsync(selected.id);
    setDeleteOpen(false);
    setSelected(null);
    router.refresh();
  }

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex flex-1 flex-col sm:flex-row gap-2 flex-wrap">
          <Input
            className="max-w-sm rounded-xl border-warm-200"
            placeholder="Cari judul, deskripsi, atau tag..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {/* Filter scope: Semua / Unit / Pribadi */}
          <div className="flex gap-1">
            {([undefined, "UNIT", "PERSONAL"] as const).map((s) => (
              <button
                key={s ?? "all"}
                type="button"
                onClick={() => selectScope(s)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  scope === s
                    ? "border-navy-600 bg-navy-50 text-navy-700"
                    : "border-warm-200 text-navy-400 hover:border-navy-300",
                )}
              >
                {s === undefined ? "Semua" : s === "UNIT" ? "Unit Kerja" : "Pribadi"}
              </button>
            ))}
          </div>
          {tag && (
            <Badge
              variant="secondary"
              className="h-9 gap-1 self-start rounded-xl px-3 text-sm bg-navy-100 text-navy-700"
            >
              tag: {tag}
              <button
                type="button"
                onClick={() => router.push(buildBahanUrl({ q, scope, page: 1 }))}
                aria-label="Hapus filter tag"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </Badge>
          )}
        </div>
        <Button size="sm" onClick={openCreate} disabled={!unitKerjaId}>
          <Plus className="h-4 w-4 mr-2" />
          Tambah Bahan
        </Button>
      </div>

      {popularTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-navy-500">Tag:</span>
          {popularTags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => toggleTag(t)}
              className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-400"
            >
              <Badge
                variant="secondary"
                className={cn(
                  "cursor-pointer rounded-md",
                  tag === t
                    ? "bg-navy-800 text-white hover:bg-navy-700"
                    : "bg-warm-100 text-navy-600 hover:bg-warm-200",
                )}
              >
                {t}
              </Badge>
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <Card className="border-warm-200">
          <EmptyState
            icon={Paperclip}
            title={emptyState.title}
            description={emptyState.description}
            action={
              <Button size="sm" onClick={openCreate} disabled={!unitKerjaId}>
                <Plus className="h-4 w-4 mr-2" />
                Tambah Bahan
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="border-warm-200 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-warm-50">
                <TableHead className="px-6">Judul</TableHead>
                <TableHead className="px-6">Tags</TableHead>
                <TableHead className="px-6">Sumber</TableHead>
                <TableHead className="px-6 w-[100px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="px-6 max-w-[260px]">
                    <div className="flex items-center gap-2">
                      {/* Favicon dari metadata URL */}
                      {b.faviconUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={b.faviconUrl}
                          alt=""
                          className="h-4 w-4 rounded-sm object-contain flex-shrink-0"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                        />
                      )}
                      <p className="truncate font-medium text-navy-900" title={b.judul}>
                        {b.judul}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="px-6">
                    {b.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {b.tags.map((rowTag) => (
                          <button
                            key={rowTag}
                            type="button"
                            onClick={() => selectTag(rowTag)}
                            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-400"
                          >
                            <Badge
                              variant="secondary"
                              className="rounded-md bg-warm-100 text-navy-600 hover:bg-warm-200 cursor-pointer"
                            >
                              {rowTag}
                            </Badge>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6">
                    {b.url ? (
                      <a
                        href={b.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-amber-700 hover:underline"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Tautan
                      </a>
                    ) : b.filePath ? (
                      <a
                        href={`/api/v1/uploads/${b.filePath}`}
                        target="_blank"
                        rel="noreferrer"
                        download
                        className="inline-flex items-center gap-1 text-sm text-amber-700 hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Unduh
                      </a>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openEdit(b)}
                        aria-label="Edit bahan"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={() => openDelete(b)}
                        aria-label="Hapus bahan"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <ListPagination
            currentCount={items.length}
            itemLabel="bahan"
            page={page}
            total={total}
            totalPages={totalPages}
            onPageChange={changePage}
          />
        </Card>
      )}

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Tambah Bahan</DialogTitle>
          </DialogHeader>
          <BahanFormFields
            unitKerjaId={unitKerjaId}
            form={form}
            onFormChange={setForm}
            uploadedFile={uploadedFile}
            onUploadedFileChange={setUploadedFile}
            onFileUpload={handleFileUpload}
            fileUploadDisabled={uploadMutation.isPending}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!form.judul || createMutation.isPending || uploadMutation.isPending}
            >
              {createMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editOpen}
        onOpenChange={(open) => {
          setEditOpen(open);
          if (!open) {
            setSelected(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Edit Bahan</DialogTitle>
            <DialogDescription>Ubah detail materi unit kerja.</DialogDescription>
          </DialogHeader>
          <BahanFormFields
            unitKerjaId={unitKerjaId}
            form={form}
            onFormChange={setForm}
            uploadedFile={uploadedFile}
            onUploadedFileChange={setUploadedFile}
            onFileUpload={handleFileUpload}
            fileUploadDisabled={uploadMutation.isPending}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={!form.judul || updateMutation.isPending || uploadMutation.isPending}
            >
              {updateMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Hapus Bahan</DialogTitle>
            <DialogDescription>
              Hapus &ldquo;{selected?.judul}&rdquo;? Lampiran di proyek/kegiatan juga akan terlepas.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
