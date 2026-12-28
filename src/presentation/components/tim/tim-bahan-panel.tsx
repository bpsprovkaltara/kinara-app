"use client";

/**
 * Modul: Komponen: tim-bahan-panel.tsx
 * Tanggung jawab: Panel bahan yang terlampir pada Tim — lampir & lepas dari library unit kerja.
 *
 * TODO Integrasi: Panel ini belum dipasang di halaman /tim karena halaman tersebut
 * menggunakan dialog per-tim (bukan detail page terpisah). Untuk memasangnya:
 *   1. Buka src/app/(dashboard)/tim/page.tsx
 *   2. Di dalam dialog "Kelola Anggota" (MANAGE MEMBERS DIALOG) atau buat tab baru,
 *      tambahkan <TimBahanPanel timId={selectedTim.id} /> saat selectedTim tidak null.
 *   Contoh: ganti konten MemberManagementPanel dengan Tabs (Anggota | Bahan)
 *   dan render TimBahanPanel di tab Bahan.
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
  useAttachTimBahan,
  useDetachTimBahan,
  useTimBahanList,
} from "@/presentation/hooks/use-bahan";

function formatBahanLabel(judul: string, tags: string[]) {
  if (tags.length === 0) return judul;
  return `${judul} · ${tags.slice(0, 2).join(", ")}${tags.length > 2 ? "…" : ""}`;
}

interface TimBahanPanelProps {
  timId: string;
}

/** Komponen: TimBahanPanel — panel bahan terlampir pada Tim. */
export function TimBahanPanel({ timId }: TimBahanPanelProps) {
  const { data: session } = useSession();
  const unitKerjaId = session?.user?.pegawai?.unitKerja?.id;
  const { data: linksRes, isLoading } = useTimBahanList(timId);
  const { data: libraryRes } = useBahanList({
    unitKerjaId,
    limit: 100,
  });
  const attachMutation = useAttachTimBahan(timId);
  const detachMutation = useDetachTimBahan(timId);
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
      <Card className="border-border p-6 text-sm text-muted-foreground">
        Unit kerja tidak tersedia di sesi. Tidak dapat mengelola bahan tim.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <Label className="text-foreground">Lampirkan dari library</Label>
          <Select value={selectedBahanId} onValueChange={setSelectedBahanId}>
            <SelectTrigger className="rounded-xl border-border mt-1">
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

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : links.length === 0 ? (
        <Card className="border-border">
          <EmptyState
            icon={Paperclip}
            title="Belum ada bahan terlampir"
            description="Lampirkan dokumen, tautan, atau materi dari library unit kerja ke tim ini."
          />
        </Card>
      ) : (
        <Card className="border-border overflow-hidden">
          <ListTable>
            <TableHeader>
              <TableRow className="bg-muted">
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
                    <div className="flex min-w-48 items-center gap-2">
                      {/* Tampilkan favicon jika tersedia */}
                      {link.bahan.faviconUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={link.bahan.faviconUrl}
                          alt=""
                          className="h-4 w-4 rounded-sm object-contain flex-shrink-0"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                        />
                      )}
                      <span className="[overflow-wrap:anywhere]">{link.bahan.judul}</span>
                    </div>
                  </TableCell>
                  <TableCell data-label="Tag" className="px-3">
                    {link.bahan.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {link.bahan.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="rounded-md bg-muted text-content-secondary"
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
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => detachMutation.mutate(link.bahanId)}
                      disabled={detachMutation.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </ListTable>
        </Card>
      )}
    </div>
  );
}
