/**
 * Modul: Pembantu pencarian global.
 * Tanggung jawab: memilih menu yang cocok dengan kueri, mengubah hasil API
 * `/search` menjadi grup tujuan yang bisa dibuka peran ini, dan menentukan ke mana
 * hasil Bahan dibuka. Murni, tanpa React, agar mudah diuji.
 */

import type { AppSidebarNavGroup, AppSidebarNavItem } from "@/presentation/components/registry-ui/app-sidebar";

/** Panjang kueri minimal sebelum API `/search` dipanggil (sama dengan route). */
export const MIN_ENTITY_QUERY_LENGTH = 2;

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

/** Batas panjang parameter `search` pada API daftar. */
const MAX_LIST_QUERY_LENGTH = 100;

/**
 * Halaman daftar dengan kotak cari terisi. Yang dikirim adalah nama, bukan kode:
 * kode seperti KEG-01 atau AKT-01 berulang di tiap proyek/RK. Nama yang
 * melebihi batas API dipotong; daftar tetap cocok karena mencari potongan teks.
 */
function withQuery(path: string, name: string) {
  const q = name
    .slice(0, MAX_LIST_QUERY_LENGTH)
    // Jangan sisakan separuh emoji di ujung potongan; encodeURIComponent menolaknya.
    .replace(/[\uD800-\uDBFF]$/, "")
    .trim();
  return `${path}?q=${encodeURIComponent(q)}`;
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
  return { kind: "internal", href: withQuery("/bahan", bahan.judul) };
}

/** Bentuk data `GET /api/v1/search` (lihat `GlobalSearchResult` di core). */
export interface GlobalSearchResponse {
  proyek?: Array<{ id: string; name: string; code: string }>;
  kegiatan?: Array<{ id: string; name: string; code: string }>;
  rkAnggota?: Array<{ id: string; name: string; code: string }>;
  rkKetua?: Array<{ id: string; name: string; code: string }>;
  tim?: Array<{ id: string; name: string }>;
  pegawai?: Array<{ id: string; namaLengkap: string; nip: string; jabatan: string }>;
  aktivitas?: Array<{
    id: string;
    name: string;
    code: string;
    status: string;
    pegawaiId?: string | null;
    pegawaiNama?: string | null;
    rkAnggotaNama?: string | null;
  }>;
  bahan?: Array<{ id: string; judul: string; url: string | null; filePath: string | null }>;
}

export type SearchEntityKind =
  | "bahan"
  | "proyek"
  | "kegiatan"
  | "aktivitas"
  | "rkAnggota"
  | "rkKetua"
  | "tim"
  | "pegawai";

export interface SearchTarget {
  /** Unik di seluruh panel; juga dipakai sebagai `value` cmdk. */
  id: string;
  kind: SearchEntityKind;
  label: string;
  /** Kode singkat (proyek, kegiatan, RK, aktivitas) yang ditampilkan sebagai lencana. */
  code?: string;
  /** Keterangan sekunder di kanan (NIP, pemilik, jenis tautan). */
  hint?: string;
  /** Status aktivitas, ditampilkan dengan StatusBadge. */
  status?: string;
  href: string;
  /** `true` bila dibuka di tab baru (tautan atau berkas Bahan). */
  external?: boolean;
}

export interface SearchTargetGroup {
  kind: SearchEntityKind;
  heading: string;
  targets: SearchTarget[];
}

export interface SearchTargetContext {
  /** Pegawai yang sedang masuk; aktivitas miliknya dibuka di Aktivitas Saya. */
  pegawaiId?: string | null;
  /** Grup menu peran ini; hasil yang halamannya tidak ada di menu disembunyikan. */
  navGroups: AppSidebarNavGroup[];
}

/**
 * Mengubah hasil API menjadi grup tujuan, urut dari yang paling sering dibuka.
 * Hasil hanya ditawarkan bila halaman tujuannya ada di menu peran ini, supaya
 * pengguna tidak diarahkan ke halaman yang menolaknya. Detail proyek
 * dikecualikan karena anggota proyek boleh membukanya tanpa menu Proyek.
 */
export function buildSearchTargetGroups(
  results: GlobalSearchResponse | null | undefined,
  { pegawaiId, navGroups }: SearchTargetContext,
): SearchTargetGroup[] {
  if (!results) return [];
  const menu = new Set(navGroups.flatMap((group) => group.items.map((item) => item.href)));
  const canOpen = (path: string) => menu.has(path);
  const groups: SearchTargetGroup[] = [];
  const push = (kind: SearchEntityKind, heading: string, targets: SearchTarget[]) => {
    if (targets.length > 0) groups.push({ kind, heading, targets });
  };

  push(
    "bahan",
    "Bahan",
    (results.bahan ?? []).map((b) => {
      const target = bahanTarget(b);
      return {
        id: `bahan:${b.id}`,
        kind: "bahan",
        label: b.judul,
        href: target.href,
        external: target.kind === "external",
        hint: target.kind === "external" ? (b.url ? "Buka tautan" : "Buka berkas") : undefined,
      };
    }),
  );

  push(
    "proyek",
    "Proyek",
    (results.proyek ?? []).map((p) => ({
      id: `proyek:${p.id}`,
      kind: "proyek",
      label: p.name,
      code: p.code,
      href: `/proyek/${p.id}`,
    })),
  );

  if (canOpen("/kegiatan")) {
    push(
      "kegiatan",
      "Kegiatan",
      (results.kegiatan ?? []).map((k) => ({
        id: `kegiatan:${k.id}`,
        kind: "kegiatan",
        label: k.name,
        code: k.code,
        href: withQuery("/kegiatan", k.name),
      })),
    );
  }

  push(
    "aktivitas",
    "Aktivitas",
    (results.aktivitas ?? []).flatMap((a): SearchTarget[] => {
      const base = { id: `aktivitas:${a.id}`, kind: "aktivitas" as const, label: a.name, code: a.code, status: a.status };
      if (pegawaiId && a.pegawaiId === pegawaiId && canOpen("/task")) {
        return [{ ...base, href: withQuery("/task", a.name) }];
      }
      // Aktivitas anggota lain tidak tampil di Aktivitas Saya; buka lewat RK Anggota-nya.
      if (a.rkAnggotaNama && canOpen("/rk-anggota")) {
        return [{ ...base, hint: a.pegawaiNama ?? undefined, href: withQuery("/rk-anggota", a.rkAnggotaNama) }];
      }
      return [];
    }),
  );

  if (canOpen("/rk-anggota")) {
    push(
      "rkAnggota",
      "RK Anggota",
      (results.rkAnggota ?? []).map((rk) => ({
        id: `rkAnggota:${rk.id}`,
        kind: "rkAnggota",
        label: rk.name,
        code: rk.code,
        href: withQuery("/rk-anggota", rk.name),
      })),
    );
  }

  if (canOpen("/rk-ketua")) {
    push(
      "rkKetua",
      "RK Ketua",
      (results.rkKetua ?? []).map((rk) => ({
        id: `rkKetua:${rk.id}`,
        kind: "rkKetua",
        label: rk.name,
        code: rk.code,
        href: withQuery("/rk-ketua", rk.name),
      })),
    );
  }

  if (canOpen("/tim")) {
    push(
      "tim",
      "Tim",
      (results.tim ?? []).map((t) => ({
        id: `tim:${t.id}`,
        kind: "tim",
        label: t.name,
        href: withQuery("/tim", t.name),
      })),
    );
  }

  if (canOpen("/pegawai")) {
    push(
      "pegawai",
      "Pegawai",
      (results.pegawai ?? []).map((p) => ({
        id: `pegawai:${p.id}`,
        kind: "pegawai",
        label: p.namaLengkap,
        hint: [p.nip, p.jabatan].filter(Boolean).join(" · ") || undefined,
        href: `/pegawai/${p.id}`,
      })),
    );
  }

  return groups;
}
