"use client";

/**
 * Modul: Komponen: global-search.tsx
 * Tanggung jawab: Kotak cari global di kiri topbar (pola `CommandSearch` registry,
 *   sama dengan Menara). Menawarkan menu peran ini dan data kinerja dari
 *   `GET /api/v1/search`; panah atas/bawah memilih, Enter membuka, Esc menutup.
 *   Pintasan: `/` atau Ctrl/⌘+K memfokuskan kotak cari.
 */

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ClipboardList,
  ExternalLink,
  FileText,
  Folder,
  ListChecks,
  Paperclip,
  User,
  Users,
} from "lucide-react";
import { CommandGroup, CommandItem } from "@/presentation/components/registry-ui/command";
import { CommandSearch } from "@/presentation/components/registry-ui/command-search";
import type { AppSidebarNavGroup } from "@/presentation/components/registry-ui/app-sidebar";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { useGlobalSearch } from "@/presentation/hooks/use-global-search";
import {
  MIN_ENTITY_QUERY_LENGTH,
  buildSearchTargetGroups,
  matchMenuItems,
  type SearchEntityKind,
  type SearchTarget,
} from "./global-search-helpers";

const DEBOUNCE_MS = 250;
/** Menu yang ditampilkan paling banyak, agar hasil data tetap terlihat. */
const MAX_MENU_MATCHES = 5;

const KIND_ICON: Record<SearchEntityKind, React.ComponentType<{ className?: string }>> = {
  bahan: Paperclip,
  proyek: Folder,
  kegiatan: ListChecks,
  aktivitas: ClipboardList,
  rkAnggota: FileText,
  rkKetua: FileText,
  tim: Users,
  pegawai: User,
};

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

interface GlobalSearchProps {
  /** Menu sidebar peran ini; dicari sebagai "Halaman" dan membatasi tujuan hasil. */
  navGroups?: AppSidebarNavGroup[];
}

/** Komponen: GlobalSearch. */
export function GlobalSearch({ navGroups = [] }: GlobalSearchProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const pegawaiId = session?.user?.pegawai?.id ?? null;
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState("");

  const trimmed = query.trim();
  const debounced = useDebouncedValue(trimmed, DEBOUNCE_MS);
  const search = useGlobalSearch(debounced);
  const wantsEntities = trimmed.length >= MIN_ENTITY_QUERY_LENGTH;
  // Hasil lama tidak ditampilkan untuk kueri yang sudah berubah.
  const isCurrent = wantsEntities && debounced === trimmed;

  const menuMatches = React.useMemo(
    () => (trimmed ? matchMenuItems(navGroups, trimmed).slice(0, MAX_MENU_MATCHES) : []),
    [navGroups, trimmed],
  );
  const entityGroups = React.useMemo(
    () => (isCurrent ? buildSearchTargetGroups(search.data, { pegawaiId, navGroups }) : []),
    [isCurrent, search.data, pegawaiId, navGroups],
  );
  const loading = wantsEntities && (!isCurrent || search.isPending);
  const hasResults = menuMatches.length > 0 || entityGroups.length > 0;

  // `/` memfokuskan kotak cari, seperti sebelumnya (Ctrl/⌘+K sudah disediakan CommandSearch).
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) return;
      const input = containerRef.current?.querySelector("input");
      if (!input) return;
      event.preventDefault();
      input.focus();
      input.select();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const close = () => {
    setQuery("");
    containerRef.current?.querySelector("input")?.blur();
  };

  const open = (target: Pick<SearchTarget, "href" | "external">) => {
    close();
    if (target.external) {
      window.open(target.href, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(target.href);
  };

  let emptyLabel = "Tidak ada hasil.";
  if (loading) emptyLabel = "Mencari…";
  else if (wantsEntities && search.isError) emptyLabel = "Pencarian gagal. Coba lagi sebentar.";
  else if (!wantsEntities) emptyLabel = "Ketik minimal 2 huruf untuk mencari data.";

  return (
    <div ref={containerRef} className="w-full max-w-sm min-w-0">
      <CommandSearch
        value={query}
        onValueChange={setQuery}
        placeholder="Cari menu, proyek, kegiatan, pegawai…"
        label="Pencarian global"
        loading={loading}
        emptyLabel={emptyLabel}
        className="max-w-none"
        // Di layar sempit panel lebih lebar dari kotak cari (yang mulai setelah
        // tombol menu); geser ke kiri supaya tidak terpotong tepi kanan layar.
        panelClassName="max-sm:-left-12"
      >
        {hasResults ? (
          <>
            {menuMatches.length > 0 ? (
              <CommandGroup heading="Halaman">
                {menuMatches.map(({ item, groupTitle }) => (
                  <CommandItem
                    key={`menu:${item.href}`}
                    value={`menu:${item.href}`}
                    onSelect={() => open({ href: item.href })}
                    className="gap-2 [&_svg]:size-4 [&_svg]:text-content-secondary"
                  >
                    {item.icon}
                    <span className="truncate text-foreground">{item.label}</span>
                    {groupTitle ? (
                      <span className="ml-auto shrink-0 pl-3 text-xs text-content-tertiary">{groupTitle}</span>
                    ) : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}

            {entityGroups.map((group) => {
              const Icon = KIND_ICON[group.kind];
              return (
                <CommandGroup key={group.kind} heading={group.heading}>
                  {group.targets.map((target) => (
                    <CommandItem
                      key={target.id}
                      value={target.id}
                      onSelect={() => open(target)}
                      className="gap-2"
                    >
                      <Icon className="size-4 shrink-0 text-content-secondary" />
                      {target.code ? (
                        <span className="shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-xs font-semibold text-content-primary">
                          {target.code}
                        </span>
                      ) : null}
                      <span className="min-w-0 truncate text-foreground">{target.label}</span>
                      {target.hint || target.status ? (
                        <span className="ml-auto flex shrink-0 items-center gap-2 pl-3">
                          {target.hint ? (
                            <span className="flex max-w-40 items-center gap-1 truncate text-xs text-content-tertiary">
                              {target.external ? <ExternalLink className="size-3 shrink-0" aria-hidden /> : null}
                              <span className="truncate">{target.hint}</span>
                            </span>
                          ) : null}
                          {target.status ? <StatusBadge status={target.status} /> : null}
                        </span>
                      ) : null}
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          </>
        ) : null}
      </CommandSearch>
    </div>
  );
}
