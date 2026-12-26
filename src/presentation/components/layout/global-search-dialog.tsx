"use client";


/**
 * Modul: Komponen: global-search-dialog.tsx
 * Tanggung jawab: Kotak cari global (tombol "Cari..." atau tombol `/`): menu yang
 *   bisa dibuka peran ini, Bahan (dibuka langsung), dan data kinerja.
 */

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Folder, FileText, Users, User, ClipboardList, Paperclip, ExternalLink } from "lucide-react";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/presentation/components/registry-ui/command";
import { apiGet } from "@/shared/lib/api-client";
import type { AppSidebarNavGroup } from "@/presentation/components/registry-ui/app-sidebar";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { bahanTarget, matchMenuItems } from "./global-search-helpers";
import { FADE_IN } from "@/presentation/components/shared/motion";

interface GlobalSearchDialogProps {
  /** Menu sidebar peran ini; ditawarkan sebagai pintasan di atas hasil pencarian. */
  navGroups?: AppSidebarNavGroup[];
}

/** Komponen: GlobalSearchDialog. */
export function GlobalSearchDialog({ navGroups = [] }: GlobalSearchDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(false);
  const router = useRouter();

  React.useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener("open-global-search", handleOpen);
    
    const down = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        (e.target as HTMLElement).tagName !== "INPUT" &&
        (e.target as HTMLElement).tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    
    return () => {
      window.removeEventListener("open-global-search", handleOpen);
      document.removeEventListener("keydown", down);
    };
  }, []);

  React.useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(null);
      return;
    }
  }, [open]);

  React.useEffect(() => {
    if (query.trim().length < 2) {
      setResults(null);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiGet<any>(`/search?q=${encodeURIComponent(query)}`);
        setResults(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [query]);

  const handleSelect = (url: string) => {
    setOpen(false);
    router.push(url);
  };

  const handleSelectBahan = (bahan: { judul: string; url: string | null; filePath: string | null }) => {
    const target = bahanTarget(bahan);
    if (target.kind === "external") {
      setOpen(false);
      window.open(target.href, "_blank", "noopener,noreferrer");
      return;
    }
    handleSelect(target.href);
  };

  const menuMatches = React.useMemo(() => matchMenuItems(navGroups, query), [navGroups, query]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen} commandProps={{ shouldFilter: false }}>
      <CommandInput
        placeholder="Cari menu, bahan, proyek, pegawai, atau aktivitas..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList className="pb-2">
        {loading && (
          <div className="flex items-center justify-center py-6 text-content-secondary text-sm gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-content-secondary" />
            <span>Sedang mencari...</span>
          </div>
        )}

        {!loading && query.trim().length >= 2 && (
          <CommandEmpty className="py-6 text-content-secondary text-sm">Tidak ada hasil ditemukan.</CommandEmpty>
        )}

        {menuMatches.length > 0 && (
          <CommandGroup heading="Menu" className={FADE_IN}>
            {menuMatches.map(({ item, groupTitle }) => (
              <CommandItem
                key={item.href}
                value={`menu ${item.label}`}
                onSelect={() => handleSelect(item.href)}
                className="flex items-center gap-2 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-content-secondary"
              >
                {item.icon}
                <span className="text-foreground">{item.label}</span>
                {groupTitle && <span className="ml-auto text-[10px] text-content-secondary">{groupTitle}</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {results && (
          <>
            {results.bahan && results.bahan.length > 0 && (
              <CommandGroup heading="Bahan" className={FADE_IN}>
                {results.bahan.map((b: any) => {
                  const target = bahanTarget(b);
                  return (
                    <CommandItem
                      key={b.id}
                      value={`bahan ${b.judul}`}
                      onSelect={() => handleSelectBahan(b)}
                      className="flex items-center gap-2"
                    >
                      <Paperclip className="h-4 w-4 text-content-secondary" />
                      <span className="text-foreground truncate">{b.judul}</span>
                      {target.kind === "external" && (
                        <span className="ml-auto flex shrink-0 items-center gap-1 text-[10px] text-content-secondary">
                          <ExternalLink className="h-3 w-3" aria-hidden />
                          {b.url ? "Buka tautan" : "Buka berkas"}
                        </span>
                      )}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}

            {results.proyek && results.proyek.length > 0 && (
              <CommandGroup heading="Proyek" className={FADE_IN}>
                {results.proyek.map((p: any) => (
                  <CommandItem
                    key={p.id}
                    value={`${p.code} ${p.name}`}
                    onSelect={() => handleSelect(`/proyek/${p.id}`)}
                    className="flex items-center gap-2"
                  >
                    <Folder className="h-4 w-4 text-content-secondary" />
                    <span className="font-semibold text-xs text-content-primary bg-muted px-1.5 py-0.5 rounded border border-border">{p.code}</span>
                    <span className="text-foreground">{p.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {results.rkAnggota && results.rkAnggota.length > 0 && (
              <CommandGroup heading="RK Anggota" className={FADE_IN}>
                {results.rkAnggota.map((rk: any) => (
                  <CommandItem
                    key={rk.id}
                    value={`${rk.code} ${rk.name}`}
                    onSelect={() => handleSelect("/rk-anggota")}
                    className="flex items-center gap-2"
                  >
                    <FileText className="h-4 w-4 text-warning" />
                    <span className="font-semibold text-xs text-content-primary bg-warning-bg px-1.5 py-0.5 rounded border border-warning/30">{rk.code}</span>
                    <span className="text-foreground">{rk.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {results.rkKetua && results.rkKetua.length > 0 && (
              <CommandGroup heading="RK Ketua" className={FADE_IN}>
                {results.rkKetua.map((rk: any) => (
                  <CommandItem
                    key={rk.id}
                    value={`${rk.code} ${rk.name}`}
                    onSelect={() => handleSelect("/rk-ketua")}
                    className="flex items-center gap-2"
                  >
                    <FileText className="h-4 w-4 text-success" />
                    <span className="font-semibold text-xs text-content-primary bg-success-bg px-1.5 py-0.5 rounded border border-success/30">{rk.code}</span>
                    <span className="text-foreground">{rk.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {results.tim && results.tim.length > 0 && (
              <CommandGroup heading="Tim" className={FADE_IN}>
                {results.tim.map((t: any) => (
                  <CommandItem
                    key={t.id}
                    value={t.name}
                    onSelect={() => handleSelect("/tim")}
                    className="flex items-center gap-2"
                  >
                    <Users className="h-4 w-4 text-info" />
                    <span className="text-foreground">{t.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {results.pegawai && results.pegawai.length > 0 && (
              <CommandGroup heading="Pegawai" className={FADE_IN}>
                {results.pegawai.map((peg: any) => (
                  <CommandItem
                    key={peg.id}
                    value={`${peg.namaLengkap} ${peg.nip} ${peg.jabatan}`}
                    onSelect={() => handleSelect("/pegawai")}
                    className="flex items-center gap-2"
                  >
                    <User className="h-4 w-4 text-info" />
                    <div className="flex flex-col">
                      <span className="text-foreground font-medium">{peg.namaLengkap}</span>
                      <span className="text-[10px] text-content-secondary">{peg.nip} - {peg.jabatan}</span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {results.aktivitas && results.aktivitas.length > 0 && (
              <CommandGroup heading="Aktivitas" className={FADE_IN}>
                {results.aktivitas.map((a: any) => (
                  <CommandItem
                    key={a.id}
                    value={`${a.code} ${a.name}`}
                    onSelect={() => handleSelect("/task")}
                    className="flex items-center gap-2"
                  >
                    <ClipboardList className="h-4 w-4 text-feedback-danger" />
                    <span className="font-semibold text-xs text-content-primary bg-feedback-danger-bg px-1.5 py-0.5 rounded border border-destructive/30">{a.code}</span>
                    <span className="text-foreground">{a.name}</span>
                    <StatusBadge status={a.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
