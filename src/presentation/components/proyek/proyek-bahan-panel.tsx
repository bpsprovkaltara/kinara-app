"use client";


/**
 * Modul: Komponen: proyek-bahan-panel.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Link2, Loader2, Paperclip, Plus, Trash2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { SectionCard } from "@/presentation/components/patterns/section-card";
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
  useAttachProyekBahan,
  useDetachProyekBahan,
  useProyekBahanList,
} from "@/presentation/hooks/use-bahan";

function formatBahanLabel(judul: string, tags: string[]) {
  if (tags.length === 0) return judul;
  return `${judul} · ${tags.slice(0, 2).join(", ")}${tags.length > 2 ? "…" : ""}`;
}

/** Komponen: ProyekBahanPanel. */
export function ProyekBahanPanel({ proyekId, readOnly = false }: { proyekId: string; readOnly?: boolean }) {
  const { data: session } = useSession();
  const unitKerjaId = session?.user?.pegawai?.unitKerja?.id;
  const { data: linksRes, isLoading } = useProyekBahanList(proyekId);
  const { data: libraryRes } = useBahanList({
    unitKerjaId,
    limit: 100,
  });
  const attachMutation = useAttachProyekBahan(proyekId);
  const detachMutation = useDetachProyekBahan(proyekId);
  const [selectedBahanId, setSelectedBahanId] = useState("");

  const links = linksRes?.data ?? [];
  const library = libraryRes?.data ?? [];
  const attachedIds = new Set(links.map((l) => l.bahanId));
  const available = library.filter((b) => !attachedIds.has(b.id));

  async function handleAttach() {
    if (!selectedBahanId) return;
    await attachMutation.mutateAsync({ bahanId: selectedBahanId });
    setSelectedBahanId("");
  }

  if (!unitKerjaId) {
    return (
      <SectionCard>
        <p className="text-sm text-muted-foreground">
          Unit kerja tidak tersedia di sesi. Tidak dapat mengelola bahan proyek.
        </p>
      </SectionCard>
    );
  }

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <Label htmlFor="proyek-bahan" className="text-foreground">Lampirkan dari library</Label>
            <Select value={selectedBahanId} onValueChange={setSelectedBahanId}>
              <SelectTrigger id="proyek-bahan" className="rounded-xl border-border mt-1 data-[placeholder]:text-content-secondary">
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
            <a href="/bahan">Kelola library</a>
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12" role="status" aria-label="Memuat bahan proyek...">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      ) : links.length === 0 ? (
        <SectionCard noPadding>
          <EmptyState
            icon={Paperclip}
            title="Belum ada bahan terlampir"
            description="Lampirkan dokumen, tautan, atau materi dari library unit kerja."
          />
        </SectionCard>
      ) : (
        <SectionCard noPadding>
          <ListTable>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="px-3">Judul</TableHead>
                <TableHead className="px-3">Tags</TableHead>
                <TableHead className="px-3">Akses</TableHead>
                <TableHead className="px-3 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((link) => (
                <TableRow key={link.id}>
                  <TableCell className="px-3 font-medium text-foreground">
                    <div className="min-w-40 [overflow-wrap:anywhere]">{link.bahan.judul}</div>
                  </TableCell>
                  <TableCell data-label="Tag" className="px-3">
                    {link.bahan.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {link.bahan.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="rounded-md bg-muted text-muted-foreground"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell data-label="Akses" className="px-3">
                    {link.bahan.url ? (
                      <a
                        href={link.bahan.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-content-accent hover:underline"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Buka
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-3 text-right">
                    {!readOnly && <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      aria-label={`Lepas bahan ${link.bahan.judul}`}
                      onClick={() => detachMutation.mutate(link.bahanId)}
                      disabled={detachMutation.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </ListTable>
        </SectionCard>
      )}
    </div>
  );
}
