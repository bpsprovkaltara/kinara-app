"use client";

/**
 * Modul: Komponen: mail-list.tsx
 * Tanggung jawab: Daftar surel Kotak Masuk: pencarian, filter belum dibaca, dan pilihan surel.
 */

import { Paperclip, Search } from "lucide-react";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Input } from "@/presentation/components/registry-ui/input";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/presentation/components/registry-ui/tabs";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { displayAddress, formatMailTime } from "@/presentation/components/kotak-masuk/mail-format";
import type { MailSummaryView } from "@/presentation/hooks/use-kotak-masuk";
import { cn } from "@/shared/utils/cn";

export type MailFilter = "semua" | "belum-dibaca";

interface MailListProps {
  items: MailSummaryView[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  unreadCount: number;
  filter: MailFilter;
  onFilterChange: (filter: MailFilter) => void;
  search: string;
  onSearchChange: (value: string) => void;
  selectedUid: number | null;
  onSelect: (uid: number) => void;
  footer?: React.ReactNode;
  now?: Date;
}

/** Komponen: MailList. */
export function MailList({
  items,
  isLoading,
  isError,
  errorMessage,
  unreadCount,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  selectedUid,
  onSelect,
  footer,
  now,
}: MailListProps) {
  return (
    <div className="flex min-h-0 flex-col">
      <div className="space-y-3 border-b border-border-default p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-tertiary" aria-hidden="true" />
          <Input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Cari pengirim atau perihal..."
            aria-label="Cari surel"
            className="pl-9"
          />
        </div>
        <Tabs value={filter} onValueChange={(value) => onFilterChange(value as MailFilter)}>
          <TabsList>
            <TabsTrigger value="semua">Semua</TabsTrigger>
            <TabsTrigger value="belum-dibaca">
              Belum dibaca{unreadCount > 0 ? ` · ${unreadCount}` : ""}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-4" aria-busy="true" aria-label="Memuat surel">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState title="Surel gagal dimuat" description={errorMessage ?? "Coba muat ulang beberapa saat lagi."} />
      ) : items.length === 0 ? (
        <EmptyState
          title={search || filter === "belum-dibaca" ? "Tidak ada surel yang cocok" : "Kotak masuk kosong"}
          description={filter === "belum-dibaca" ? "Semua surel sudah dibaca." : undefined}
        />
      ) : (
        <ul className="divide-y divide-border-default" aria-label="Daftar surel">
          {items.map((mail) => {
            const selected = mail.uid === selectedUid;
            return (
              <li key={mail.uid}>
                <button
                  type="button"
                  onClick={() => onSelect(mail.uid)}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "relative flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    selected && "bg-surface-sunken before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-brand-primary",
                  )}
                >
                  <span className="flex items-center gap-2">
                    {!mail.seen && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-accent" aria-label="Belum dibaca" />}
                    <span className={cn("min-w-0 flex-1 truncate text-sm", !mail.seen ? "font-semibold text-content-primary" : "text-content-primary")}>
                      {displayAddress(mail.from)}
                    </span>
                    <span className="shrink-0 text-xs text-content-secondary">{formatMailTime(mail.date, now)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={cn("min-w-0 flex-1 truncate text-sm", !mail.seen ? "font-medium text-content-primary" : "text-content-secondary")}>
                      {mail.subject}
                    </span>
                    {mail.hasAttachments && (
                      <Badge variant="outline" className="shrink-0">
                        <Paperclip aria-hidden="true" />
                        <span className="sr-only">Ada lampiran</span>
                      </Badge>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {footer}
    </div>
  );
}
