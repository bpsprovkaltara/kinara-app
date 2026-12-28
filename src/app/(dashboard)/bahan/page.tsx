"use client";


/**
 * Modul: Halaman: /bahan
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { isAuditor } from "@/application/policies/role-policy";
import { FileText, Loader2, Paperclip, Plus, Link2, Pencil, Trash2, X } from "lucide-react";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import type { UploadedFileInfo } from "@/presentation/components/shared/file-dropzone";
import {
  BahanFormFields,
  type BahanFormState,
} from "@/presentation/components/bahan/bahan-form-fields";
import { normalizeTags } from "@/presentation/components/shared/tags-input";
import { ClampedText } from "@/presentation/components/shared/clamped-text";
import { ListTable } from "@/presentation/components/shared/list-table";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { Button } from "@/presentation/components/registry-ui/button";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Card } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/registry-ui/dialog";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import {
  useBahanList,
  useBahanTags,
  useCreateBahan,
  useUpdateBahan,
  useDeleteBahan,
  type BahanData,
  type BahanFilters,
} from "@/presentation/hooks/use-bahan";
import { useUploadFile } from "@/presentation/hooks/use-upload";
import { cn } from "@/shared/utils/cn";
import { useSearchQueryParam } from "@/presentation/hooks/use-search-query-param";

const PAGE_LIMIT = 20;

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

export default function BahanPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const unitKerjaId = session?.user?.pegawai?.unitKerja?.id;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [activeTag, setActiveTag] = useState<string | undefined>();
  /** Filter scope: undefined = semua, UNIT = unit kerja, PERSONAL = pribadi */
  const [activeScope, setActiveScope] = useState<BahanFilters["scope"]>(undefined);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<BahanData | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [uploadedFile, setUploadedFile] = useState<UploadedFileInfo | null>(null);

  // Tautan `/bahan?q=...` (mis. dari pencarian global) langsung mengisi kotak cari.
  useSearchQueryParam(setSearch);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, activeTag, activeScope]);

  const listFilters = useMemo(
    () => ({
      unitKerjaId,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(activeTag ? { tag: activeTag } : {}),
      ...(activeScope ? { scope: activeScope } : {}),
      page: String(page),
      limit: String(PAGE_LIMIT),
    }),
    [unitKerjaId, debouncedSearch, activeTag, activeScope, page],
  );

  const { data, isLoading } = useBahanList(listFilters);
  const { data: tagsRes } = useBahanTags(unitKerjaId);
  const createMutation = useCreateBahan();
  const updateMutation = useUpdateBahan();
  const deleteMutation = useDeleteBahan();
  const uploadMutation = useUploadFile();
  const items = data?.data ?? [];
  const total = data?.total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const popularTags = (tagsRes?.data ?? []).slice(0, 10);
  const emptyState = getEmptyStateContent(debouncedSearch, activeTag);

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
  }

  // false menahan ConfirmDialog tetap terbuka saat hapus gagal.
  async function handleDelete() {
    if (!selected) return false;
    try {
      await deleteMutation.mutateAsync(selected.id);
    } catch {
      return false;
    }
    setDeleteOpen(false);
    setSelected(null);
    return true;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bahan"
        description="Materi referensi unit kerja — dapat dilampirkan ke proyek atau kegiatan."
      />

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex flex-1 flex-col sm:flex-row gap-2 flex-wrap">
          <Input
            className="max-w-sm rounded-xl border-border-subtle"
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
                onClick={() => setActiveScope(s)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  activeScope === s
                    ? "border-primary bg-surface-sunken text-content-primary"
                    : "border-border-subtle text-content-secondary hover:border-border-strong",
                )}
              >
                {s === undefined ? "Semua" : s === "UNIT" ? "Unit Kerja" : "Pribadi"}
              </button>
            ))}
          </div>
          {activeTag && (
            <Badge
              variant="secondary"
              className="h-9 gap-1 self-start rounded-xl px-3 text-sm bg-muted text-content-primary"
            >
              tag: {activeTag}
              <button
                type="button"
                onClick={() => setActiveTag(undefined)}
                aria-label="Hapus filter tag"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </Badge>
          )}
        </div>
        {!readOnly && (
          <Button size="sm" onClick={openCreate} disabled={!unitKerjaId}>
            <Plus className="h-4 w-4 mr-2" />
            Tambah Bahan
          </Button>
        )}
      </div>

      {popularTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-content-secondary">Tag:</span>
          {popularTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setActiveTag(activeTag === tag ? undefined : tag);
                setSearch("");
              }}
              className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Badge
                variant="secondary"
                className={cn(
                  "cursor-pointer rounded-md",
                  activeTag === tag
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-surface-sunken text-content-secondary hover:bg-border-subtle",
                )}
              >
                {tag}
              </Badge>
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-content-secondary" />
        </div>
      ) : items.length === 0 ? (
        <Card variant="surface">
          <EmptyState
            icon={Paperclip}
            title={emptyState.title}
            description={emptyState.description}
            action={!readOnly && (
              <Button size="sm" onClick={openCreate} disabled={!unitKerjaId}>
                <Plus className="h-4 w-4 mr-2" />
                Tambah Bahan
              </Button>
            )}
          />
        </Card>
      ) : (
        <Card variant="surface" className="overflow-hidden">
          <ListTable>
            <TableHeader>
              <TableRow className="bg-surface-canvas">
                <TableHead className="px-4">Judul</TableHead>
                <TableHead className="px-4">Tags</TableHead>
                <TableHead className="px-4">Sumber</TableHead>
                <TableHead className="px-4 w-[100px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="px-4">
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
                      <ClampedText lines={2} className="min-w-56" textClassName="font-medium text-content-primary">
                        {b.judul}
                      </ClampedText>
                    </div>
                  </TableCell>
                  <TableCell data-label="Tag" className="px-4">
                    {b.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {b.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setActiveTag(tag);
                              setSearch("");
                            }}
                            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Badge
                              variant="secondary"
                              className="rounded-md bg-surface-sunken text-content-secondary hover:bg-border-subtle cursor-pointer"
                            >
                              {tag}
                            </Badge>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-content-secondary">—</span>
                    )}
                  </TableCell>
                  <TableCell data-label="Sumber" className="px-4">
                    {b.url ? (
                      <a
                        href={b.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-content-brand underline-offset-2 hover:underline"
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
                        className="inline-flex items-center gap-1 text-sm text-content-brand underline-offset-2 hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Unduh
                      </a>
                    ) : (
                      <span className="text-xs text-content-secondary">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 text-right">
                    {!readOnly && (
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
                          className="h-8 w-8 text-feedback-danger hover:text-feedback-danger hover:bg-feedback-danger-bg"
                          onClick={() => openDelete(b)}
                          aria-label="Hapus bahan"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </ListTable>
          <ListPagination
            currentCount={items.length}
            itemLabel="bahan"
            page={page}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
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

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) deleteMutation.reset();
        }}
        title="Hapus Bahan"
        description={`Hapus “${selected?.judul}”? Lampiran di proyek/kegiatan juga akan terlepas.`}
        confirmLabel="Hapus"
        busyLabel="Menghapus…"
        variant="destructive"
        showReason={false}
        busy={deleteMutation.isPending}
        error={deleteMutation.error?.message}
        onConfirm={handleDelete}
      />
    </div>
  );
}
