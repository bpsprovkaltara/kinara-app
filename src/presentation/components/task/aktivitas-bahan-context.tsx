"use client";

/**
 * Modul: Komponen: aktivitas-bahan-context.tsx
 * Tanggung jawab: Menampilkan daftar bahan kegiatan yang terkait dengan sebuah
 *   aktivitas secara read-only. Dipasang di sheet pelaksanaan agar anggota dapat
 *   melihat referensi/materi kegiatan tanpa perlu berpindah halaman.
 *
 * Tidak ada perubahan schema/API — memanfaatkan KegiatanBahan yang sudah ada
 * via hook `useKegiatanBahanList`.
 */

import { BookOpen, ExternalLink, File, Loader2 } from "lucide-react";
import { useKegiatanBahanList } from "@/presentation/hooks/use-bahan";
import { classifyLampiran, lampiranHref } from "@/shared/utils/lampiran-file-rules";

interface AktivitasBahanContextProps {
  /** ID kegiatan yang terkait dengan aktivitas; boleh kosong/undefined — komponen tidak dirender. */
  kegiatanId?: string | null;
}

/**
 * Komponen: AktivitasBahanContext.
 * Render daftar bahan yang dilampirkan pada kegiatan tertentu (read-only).
 * Muncul hanya jika `kegiatanId` terisi dan ada setidaknya satu bahan.
 */
export function AktivitasBahanContext({ kegiatanId }: AktivitasBahanContextProps) {
  // Tidak render apapun jika tidak ada kegiatanId
  const { data: bahanRes, isLoading } = useKegiatanBahanList(kegiatanId ?? "");

  if (!kegiatanId) return null;

  const bahanList = bahanRes?.data ?? [];

  // Tidak render jika data sudah dimuat dan kosong
  if (!isLoading && bahanList.length === 0) return null;

  return (
    <div className="space-y-2 border-t border-border pt-4">
      <h3 className="text-sm font-medium text-foreground flex items-center gap-2">
        <BookOpen className="h-4 w-4 text-muted-foreground" />
        Bahan kegiatan ({isLoading ? "…" : bahanList.length})
      </h3>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Memuat bahan...
        </div>
      ) : (
        <ul className="space-y-1.5">
          {bahanList.map((link) => {
            const { bahan } = link;
            // Klasifikasikan agar ikon relevan bisa ditampilkan di masa depan
            const _type = classifyLampiran({
              jenis: bahan.filePath ? "DOKUMEN" : "LINK",
              url: bahan.url,
              filePath: bahan.filePath,
              mimeType: bahan.mimeType ?? undefined,
            });
            const href = lampiranHref({
              url: bahan.url,
              filePath: bahan.filePath,
            });

            return (
              <li key={link.id} className="flex items-start gap-2 text-sm">
                {/* Ikon kecil sebagai indikator jenis */}
                {href ? (
                  <ExternalLink className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />
                ) : (
                  <File className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-content-secondary hover:text-foreground hover:underline font-medium truncate block"
                    >
                      {bahan.judul}
                    </a>
                  ) : (
                    <span className="text-content-secondary font-medium truncate block">{bahan.judul}</span>
                  )}
                  {link.catatan && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{link.catatan}</p>
                  )}
                  {bahan.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {bahan.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="inline-block bg-muted text-content-secondary text-[10px] px-1.5 py-0.5 rounded"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
