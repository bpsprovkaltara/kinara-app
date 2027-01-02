"use client";


/**
 * Modul: Komponen: kegiatan-bahan-panel.tsx
 * Tanggung jawab: Daftar Bahan satu kegiatan: lampirkan dari library, buka, dan lepas.
 */

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Link2, Loader2, Paperclip, Plus, Trash2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import { ListTable } from "@/presentation/components/shared/list-table";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Badge } from "@/presentation/components/registry-ui/badge";
import {
  useBahanList,
  useAttachKegiatanBahan,
  useDetachKegiatanBahan,
  useKegiatanBahanList,
} from "@/presentation/hooks/use-bahan";

function formatBahanLabel(judul: string, tags: string[]) {
  if (tags.length === 0) return judul;
  return `${judul} · ${tags.slice(0, 2).join(", ")}${tags.length > 2 ? "…" : ""}`;
}

/** Komponen: KegiatanBahanPanel. */
export function KegiatanBahanPanel({ kegiatanId, readOnly = false }: { kegiatanId: string; readOnly?: boolean }) {
  const { data: session } = useSession();
  const unitKerjaId = session?.user?.pegawai?.unitKerja?.id;
  const { data: linksRes, isLoading } = useKegiatanBahanList(kegiatanId);
  const { data: libraryRes } = useBahanList({ unitKerjaId, scope: "UNIT", limit: 100 });
  const attachMutation = useAttachKegiatanBahan(kegiatanId);
  const detachMutation = useDetachKegiatanBahan(kegiatanId);
  const [selectedBahanId, setSelectedBahanId] = useState("");

  const links = linksRes?.data ?? [];
  const library = libraryRes?.data ?? [];
  const attachedIds = new Set(links.map((l) => l.bahanId));
  const available = library.filter((b) => b.scope === "UNIT" && !attachedIds.has(b.id));

  async function handleAttach() {
    if (!selectedBahanId) return;
    await attachMutation.mutateAsync({ bahanId: selectedBahanId });
    setSelectedBahanId("");
  }

  if (!unitKerjaId) {
    return (
      <Card variant="surface" className="p-6 text-sm text-content-secondary">
        Unit kerja tidak tersedia di sesi.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <Label className="text-content-primary">Lampirkan dari pustaka</Label>
            <p className="mt-1 text-xs text-content-secondary">Bahan pribadi tidak ditampilkan karena hanya bisa dibuka oleh pembuatnya.</p>
            <Select value={selectedBahanId} onValueChange={setSelectedBahanId}>
              <SelectTrigger aria-label="Lampirkan dari pustaka" className="rounded-xl border-border-subtle mt-1">
                <SelectValue placeholder="Pilih bahan unit kerja" />
              </SelectTrigger>
              <SelectContent>
                {available.length === 0 ? (
                  <SelectItem value="__none" disabled>
                    Tidak ada bahan tersedia
                  </SelectItem>
                ) : (
                  available.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {formatBahanLabel(b.judul, b.tags)}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <Button
            size="sm"
            onClick={handleAttach}
            disabled={!selectedBahanId || attachMutation.isPending}
          >
            {attachMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4 mr-1" />
            )}
            Lampirkan
          </Button>
          <Button size="sm" variant="outline" asChild>
            <a href="/bahan">Kelola pustaka</a>
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-content-secondary" />
        </div>
      ) : links.length === 0 ? (
        <Card variant="surface">
          <EmptyState
            icon={Paperclip}
            title="Belum ada bahan terlampir"
            description={readOnly ? undefined : "Lampirkan dokumen atau tautan dari pustaka unit kerja ke kegiatan ini."}
          />
        </Card>
      ) : (
        <Card variant="surface" className="overflow-hidden">
          <ListTable>
            <TableHeader>
              <TableRow className="bg-surface-canvas">
                <TableHead className="px-3">Judul</TableHead>
                <TableHead className="px-3">Tag</TableHead>
                <TableHead className="px-3">Akses</TableHead>
                {!readOnly && <TableHead className="px-3 text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((link) => (
                <TableRow key={link.id}>
                  <TableCell className="px-3 font-medium text-content-primary">
                    <div className="min-w-40 [overflow-wrap:anywhere]">{link.bahan.judul}</div>
                    {link.bahan.deskripsi && (
                      <p className="whitespace-pre-wrap text-sm font-normal text-content-secondary [overflow-wrap:anywhere]">
                        {link.bahan.deskripsi}
                      </p>
                    )}
                  </TableCell>
                  <TableCell data-label="Tag" className="px-3">
                    {link.bahan.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {link.bahan.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="rounded-md bg-surface-sunken text-content-secondary"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-content-secondary">—</span>
                    )}
                  </TableCell>
                  <TableCell data-label="Akses" className="px-3">
                    {link.bahan.url && (
                      <a
                        href={link.bahan.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-content-accent hover:underline"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Buka
                      </a>
                    )}
                    {link.bahan.filePath && (
                      <a
                        href={`/api/v1/uploads/${link.bahan.filePath}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 whitespace-nowrap text-sm text-content-accent hover:underline"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        Buka berkas
                      </a>
                    )}
                    {!link.bahan.url && !link.bahan.filePath && (
                      <span className="text-xs text-content-secondary">—</span>
                    )}
                  </TableCell>
                  {!readOnly && (
                    <TableCell className="px-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Lepas bahan ${link.bahan.judul}`}
                        className="text-feedback-danger"
                        onClick={() => detachMutation.mutate(link.bahanId)}
                        disabled={detachMutation.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </ListTable>
        </Card>
      )}
    </div>
  );
}
