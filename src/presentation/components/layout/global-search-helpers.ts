/**
 * Modul: Pembantu pencarian global.
 * Tanggung jawab: memilih menu yang cocok dengan kueri dan menentukan ke mana
 * hasil Bahan dibuka. Murni, tanpa React, agar mudah diuji.
 */

import type { AppSidebarNavGroup, AppSidebarNavItem } from "@/presentation/components/registry-ui/app-sidebar";

export interface MenuMatch {
  item: AppSidebarNavItem & { href: string };
  groupTitle: string;
}

/**
 * Menu yang cocok dengan kueri (label atau nama grup). Kueri kosong
 * mengembalikan semua menu, sehingga kotak cari juga berfungsi sebagai peluncur menu.
 */
export function matchMenuItems(groups: AppSidebarNavGroup[], query: string): MenuMatch[] {
  const q = query.trim().toLowerCase();
  return groups.flatMap((group) =>
    group.items
      .filter((item): item is AppSidebarNavItem & { href: string } => !!item.href && !item.disabled)
      .filter((item) => !q || item.label.toLowerCase().includes(q) || (group.title ?? "").toLowerCase().includes(q))
      .map((item) => ({ item, groupTitle: group.title ?? "" })),
  );
}

export interface BahanTarget {
  /** `external` dibuka di tab baru; `internal` dibuka di dalam Kinara. */
  kind: "external" | "internal";
  href: string;
}

/**
 * Tautan http(s) dan berkas unggahan dibuka langsung di tab baru. Selain itu
 * (tanpa tautan/berkas, atau skema lain) dibuka di halaman Bahan dengan kueri judul.
 */
export function bahanTarget(bahan: { judul: string; url: string | null; filePath: string | null }): BahanTarget {
  if (bahan.url) {
    try {
      const parsed = new URL(bahan.url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return { kind: "external", href: parsed.toString() };
      }
    } catch {
      // URL tidak valid: jatuh ke halaman Bahan.
    }
  }
  if (bahan.filePath) {
    return { kind: "external", href: `/api/v1/uploads/${bahan.filePath}` };
  }
  return { kind: "internal", href: `/bahan?q=${encodeURIComponent(bahan.judul)}` };
}
