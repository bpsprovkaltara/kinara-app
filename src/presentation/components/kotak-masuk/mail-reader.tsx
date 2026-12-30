"use client";

/**
 * Modul: Komponen: mail-reader.tsx
 * Tanggung jawab: Menampilkan satu surel: kepala surel, isi dalam iframe sandbox
 *   (HTML disanitasi, gambar luar disembunyikan), dan lampiran untuk diunduh.
 */

import { useMemo, useState } from "react";
import { ExternalLink, FileText, ImageOff, Mail } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { LinkButton } from "@/presentation/components/registry-ui/link-button";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { buildMailDocument } from "@/presentation/components/kotak-masuk/mail-html";
import {
  addressInitials,
  displayAddress,
  formatBytes,
  formatMailDateLong,
} from "@/presentation/components/kotak-masuk/mail-format";
import {
  kotakMasukAttachmentUrl,
  type MailAddressView,
  type MailDetailView,
} from "@/presentation/hooks/use-kotak-masuk";

interface MailReaderProps {
  mail: MailDetailView | undefined;
  isLoading: boolean;
  errorMessage?: string | null;
  webmailUrl: string | null;
}

function addressLine(addresses: MailAddressView[]): string {
  return addresses.map((a) => (a.name && a.address ? `${a.name} <${a.address}>` : displayAddress(a))).join(", ");
}

function MailBody({ mail }: { mail: MailDetailView }) {
  const [allowRemoteImages, setAllowRemoteImages] = useState(false);
  const document = useMemo(
    () => (mail.html ? buildMailDocument(mail.html, { allowRemoteImages }) : null),
    [mail.html, allowRemoteImages],
  );

  if (!document) {
    return (
      <div className="whitespace-pre-wrap break-words rounded-lg border border-border-default bg-background p-4 text-sm text-content-primary">
        {mail.text?.trim() || "(surel tanpa isi)"}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {document.remoteImages > 0 && !allowRemoteImages && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-feedback-warning-bg px-3 py-2 text-sm text-feedback-warning">
          <span className="flex items-center gap-2">
            <ImageOff className="h-4 w-4" aria-hidden="true" />
            Gambar dari luar disembunyikan untuk privasi.
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAllowRemoteImages(true)}>
            Tampilkan gambar
          </Button>
        </div>
      )}
      <iframe
        title="Isi surel"
        // Tanpa allow-scripts dan allow-same-origin: skrip pengirim tidak jalan dan tidak bisa membaca Kinara.
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
        srcDoc={document.srcDoc}
        className="min-h-[420px] w-full flex-1 rounded-lg border border-border-default bg-white"
      />
    </div>
  );
}

/** Komponen: MailReader. */
export function MailReader({ mail, isLoading, errorMessage, webmailUrl }: MailReaderProps) {
  if (isLoading) {
    return (
      <div className="space-y-4 p-6" aria-busy="true" aria-label="Memuat surel">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (errorMessage) return <EmptyState title="Surel gagal dibuka" description={errorMessage} />;
  if (!mail) return <EmptyState icon={Mail} title="Pilih surel untuk dibaca" />;

  return (
    <article className="flex h-full min-h-0 flex-col gap-4 p-4 sm:p-6" aria-label={mail.subject}>
      <header className="space-y-3">
        <h2 className="text-xl font-semibold text-content-primary">{mail.subject}</h2>
        <div className="flex items-start gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-primary text-sm font-semibold text-brand-primary-fg"
            aria-hidden="true"
          >
            {addressInitials(mail.from)}
          </span>
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium text-content-primary">
              {displayAddress(mail.from)}
              {mail.from?.name && mail.from.address && (
                <span className="font-normal text-content-secondary"> &lt;{mail.from.address}&gt;</span>
              )}
            </p>
            <p className="text-content-secondary">{formatMailDateLong(mail.date)}</p>
            {mail.to.length > 0 && <p className="truncate text-content-secondary">Kepada: {addressLine(mail.to)}</p>}
            {mail.cc.length > 0 && <p className="truncate text-content-secondary">Tembusan: {addressLine(mail.cc)}</p>}
          </div>
          {webmailUrl && (
            <LinkButton href={webmailUrl} target="_blank" rel="noopener noreferrer" variant="outline" size="sm">
              <ExternalLink aria-hidden="true" />
              Balas di webmail
            </LinkButton>
          )}
        </div>
      </header>

      <MailBody key={mail.uid} mail={mail} />

      {mail.attachments.length > 0 && (
        <section aria-label="Lampiran" className="flex flex-wrap gap-2">
          {mail.attachments.map((attachment) => (
            <a
              key={attachment.index}
              href={kotakMasukAttachmentUrl(mail.uid, attachment.index)}
              download={attachment.filename}
              className="flex max-w-xs items-center gap-3 rounded-lg border border-border-default bg-background px-3 py-2 text-sm hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <FileText className="h-5 w-5 shrink-0 text-content-tertiary" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block truncate text-content-primary">{attachment.filename}</span>
                <span className="block text-xs text-content-secondary">{formatBytes(attachment.sizeBytes)} · Unduh</span>
              </span>
            </a>
          ))}
        </section>
      )}
    </article>
  );
}
