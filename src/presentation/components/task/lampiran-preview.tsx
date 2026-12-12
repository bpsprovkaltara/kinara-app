"use client";

/**
 * Komponen: LampiranPreview
 * Tanggung jawab: Render preview inline bukti dukung (foto/PDF/video) beserta
 * dialog "perbesar" — tanpa dependensi library viewer eksternal.
 * File internal dilayani via /api/v1/uploads/{filePath} yang sudah same-origin
 * sehingga cookie sesi NextAuth otomatis dikirim browser.
 */

import { useState } from "react";
import { ExternalLink, Maximize2, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/presentation/components/registry-ui/dialog";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  classifyLampiran,
  lampiranHref,
  toGoogleDrivePreviewUrl,
  type LampiranFileInfo,
} from "@/shared/utils/lampiran-file-rules";

interface LampiranPreviewProps {
  lampiran: LampiranFileInfo & { judul?: string };
}

/** Preview inline + dialog perbesar untuk satu lampiran. */
export function LampiranPreview({ lampiran }: LampiranPreviewProps) {
  const [enlarged, setEnlarged] = useState(false);
  const [imgError, setImgError] = useState(false);

  const href = lampiranHref(lampiran);
  const type = classifyLampiran(lampiran);

  if (!href) return null;

  const label = lampiran.judul ?? "Bukti dukung";

  return (
    <>
      <div className="mt-2 rounded-lg overflow-hidden border border-border bg-muted/20">
        {type === "image" && !imgError && (
          <div className="relative group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={href}
              alt={label}
              className="w-full max-h-56 object-contain bg-muted"
              onError={() => setImgError(true)}
            />
            <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                size="sm"
                variant="secondary"
                className="h-7 px-2 text-xs"
                onClick={() => setEnlarged(true)}
              >
                <Maximize2 className="h-3 w-3 mr-1" />
                Perbesar
              </Button>
            </div>
          </div>
        )}

        {type === "pdf" && (
          <div className="relative">
            <iframe
              src={href}
              title={label}
              className="w-full h-72 border-0"
              loading="lazy"
            />
            <div className="absolute top-1.5 right-1.5 flex gap-1">
              <Button
                size="sm"
                variant="secondary"
                className="h-7 px-2 text-xs"
                onClick={() => setEnlarged(true)}
              >
                <Maximize2 className="h-3 w-3 mr-1" />
                Perbesar
              </Button>
            </div>
          </div>
        )}

        {type === "video" && (
          <div className="relative group">
            <video
              src={href}
              controls
              className="w-full max-h-56 bg-black"
              preload="metadata"
            />
          </div>
        )}

        {type === "gdrive" && (
          <div className="relative">
            <iframe
              src={toGoogleDrivePreviewUrl(href) ?? href}
              title={label}
              className="w-full h-72 border-0"
              loading="lazy"
              allow="autoplay"
            />
            <div className="absolute top-1.5 right-1.5 flex gap-1">
              <Button
                size="sm"
                variant="secondary"
                className="h-7 px-2 text-xs"
                onClick={() => setEnlarged(true)}
              >
                <Maximize2 className="h-3 w-3 mr-1" />
                Perbesar
              </Button>
            </div>
          </div>
        )}

        {(type === "other" || (type === "image" && imgError)) && (
          <div className="flex items-center gap-2 px-3 py-2.5 text-sm text-content-secondary">
            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="flex-1 truncate text-xs">{label}</span>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-content-secondary hover:text-foreground underline shrink-0"
            >
              <ExternalLink className="h-3 w-3" />
              Buka
            </a>
          </div>
        )}
      </div>

      {/* Dialog perbesar untuk gambar dan PDF */}
      <Dialog open={enlarged} onOpenChange={setEnlarged}>
        <DialogContent className="max-w-4xl w-full p-0 overflow-hidden">
          <DialogTitle className="sr-only">{label}</DialogTitle>
          <div className="flex flex-col h-[90vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
              <span className="text-sm font-medium text-foreground truncate pr-4">{label}</span>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground shrink-0"
              >
                <ExternalLink className="h-3 w-3" />
                Buka di tab baru
              </a>
            </div>

            <div className="flex-1 overflow-hidden bg-muted">
              {type === "image" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={href}
                  alt={label}
                  className="w-full h-full object-contain"
                />
              )}
              {type === "pdf" && (
                <iframe
                  src={href}
                  title={label}
                  className="w-full h-full border-0"
                />
              )}
              {type === "video" && (
                <video
                  src={href}
                  controls
                  className="w-full h-full"
                  autoPlay
                />
              )}
              {type === "gdrive" && (
                <iframe
                  src={toGoogleDrivePreviewUrl(href) ?? href}
                  title={label}
                  className="w-full h-full border-0"
                  allow="autoplay"
                />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
