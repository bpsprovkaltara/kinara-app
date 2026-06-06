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
} from "@/presentation/components/ui/dialog";
import { Button } from "@/presentation/components/ui/button";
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
      <div className="mt-2 rounded-lg overflow-hidden border border-warm-200 bg-warm-50/50">
        {type === "image" && !imgError && (
          <div className="relative group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={href}
              alt={label}
              className="w-full max-h-56 object-contain bg-warm-100"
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
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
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
          <div className="flex items-center gap-2 px-3 py-2.5 text-sm text-navy-600">
            <FileText className="h-4 w-4 shrink-0 text-navy-400" />
            <span className="flex-1 truncate text-xs">{label}</span>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-navy-600 hover:text-navy-900 underline shrink-0"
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
            <div className="flex items-center justify-between px-4 py-3 border-b border-warm-200 bg-white">
              <span className="text-sm font-medium text-navy-800 truncate pr-4">{label}</span>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-navy-500 hover:text-navy-800 shrink-0"
              >
                <ExternalLink className="h-3 w-3" />
                Buka di tab baru
              </a>
            </div>

            <div className="flex-1 overflow-hidden bg-warm-100">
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
                // eslint-disable-next-line jsx-a11y/media-has-caption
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
