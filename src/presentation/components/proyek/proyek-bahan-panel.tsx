"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Link2, Loader2, Paperclip, Plus, Trash2 } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Label } from "@/presentation/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import {
  useBahanList,
  useAttachProyekBahan,
  useDetachProyekBahan,
  useProyekBahanList,
} from "@/presentation/hooks/use-bahan";

const JENIS_LABEL: Record<string, string> = {
  LINK: "Tautan",
  DOKUMEN: "Dokumen",
  FOTO: "Foto",
  VIDEO: "Video",
  LAINNYA: "Lainnya",
};

export function ProyekBahanPanel({ proyekId }: { proyekId: string }) {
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
      <Card className="border-warm-200 p-6 text-sm text-navy-500">
        Unit kerja tidak tersedia di sesi. Tidak dapat mengelola bahan proyek.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <Label className="text-navy-700">Lampirkan dari library</Label>
          <Select value={selectedBahanId} onValueChange={setSelectedBahanId}>
            <SelectTrigger className="rounded-xl border-warm-200 mt-1">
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
                    [{JENIS_LABEL[b.jenis] || b.jenis}] {b.judul}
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
          <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
        </div>
      ) : links.length === 0 ? (
        <Card className="border-warm-200">
          <EmptyState
            icon={Paperclip}
            title="Belum ada bahan terlampir"
            description="Lampirkan dokumen, tautan, atau materi dari library unit kerja."
          />
        </Card>
      ) : (
        <Card className="border-warm-200 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-warm-50">
                <TableHead className="px-6">Judul</TableHead>
                <TableHead className="px-6">Jenis</TableHead>
                <TableHead className="px-6">Akses</TableHead>
                <TableHead className="px-6 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((link) => (
                <TableRow key={link.id}>
                  <TableCell className="px-6 font-medium text-navy-900">
                    {link.bahan.judul}
                  </TableCell>
                  <TableCell className="px-6 text-sm text-navy-600">
                    {JENIS_LABEL[link.bahan.jenis] || link.bahan.jenis}
                  </TableCell>
                  <TableCell className="px-6">
                    {link.bahan.url ? (
                      <a
                        href={link.bahan.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-amber-700 hover:underline"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Buka
                      </a>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600"
                      onClick={() => detachMutation.mutate(link.bahanId)}
                      disabled={detachMutation.isPending}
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
    </div>
  );
}
