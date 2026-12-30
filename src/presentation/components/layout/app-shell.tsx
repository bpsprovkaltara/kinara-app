"use client";

/**
 * Modul: Kerangka aplikasi Kinara.
 * Tanggung jawab: merangkai AppShell registry BPS dengan navigasi per peran,
 * akun pengguna, pencarian global (kiri topbar), notifikasi (kanan topbar),
 * dan judul halaman di atas konten.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Building2, LogOut } from "lucide-react";
import { AppShell as RegistryAppShell } from "@/presentation/components/registry-ui/app-shell";
import type { AppSidebarNavItem } from "@/presentation/components/registry-ui/app-sidebar";
import { SidebarAccount } from "@/presentation/components/registry-ui/sidebar-account";
import { Button } from "@/presentation/components/registry-ui/button";
import { KinaraMark } from "@/presentation/components/shared/kinara-mark";
import { KinaraWordmark } from "@/presentation/components/shared/kinara-wordmark";
import { useIsKetuaTim } from "@/presentation/hooks/use-anggota-tim";
import { buildNavGroups, findActiveNavId } from "./navigation";
import { isAuditor } from "@/application/policies/role-policy";
import { TopbarActions } from "./topbar-actions";
import { GlobalSearch } from "./global-search";

// Kunci lama dipertahankan agar pilihan lebar sidebar pengguna tidak hilang.
const SIDEBAR_STORAGE_KEY = "sidebarExpanded";

interface PageTitleEntry {
  prefix: string;
  title: string;
  description: string;
  detail?: [string, string];
  /** Halaman sudah menggambar judulnya sendiri (PageHeader); kerangka hanya memberi h1 untuk pembaca layar. */
  ownHeader?: boolean;
}

const PAGE_TITLES: PageTitleEntry[] = [
  { prefix: "/dashboard", title: "Ringkasan", description: "Ringkasan kinerja dan aktivitas Anda" },
  {
    prefix: "/kegiatan",
    title: "Kegiatan",
    description: "Daftar kegiatan proyek",
    detail: ["Bahan Kegiatan", "Dokumen dan tautan yang dilampirkan ke kegiatan"],
  },
  { prefix: "/iku", title: "IKU", description: "Indikator Kinerja Utama" },
  {
    prefix: "/proyek",
    title: "Proyek",
    description: "Daftar proyek kinerja aktif",
    detail: ["Detail Proyek", "Informasi detail, anggota, dan aktivitas proyek"],
  },
  { prefix: "/rencana-kinerja", title: "Rencana Kinerja", description: "Kelola target sasaran dan rencana kerja tahunan" },
  { prefix: "/rk-anggota", title: "RK Anggota", description: "Kelola Rencana Kinerja Anggota" },
  { prefix: "/rk-ketua", title: "RK Ketua", description: "Rencana Kinerja Ketua Tim" },
  { prefix: "/task", title: "Aktivitas Saya", description: "Kelola aktivitas kerja Anda" },
  { prefix: "/tim", title: "Manajemen Tim", description: "Kelola tim kerja dan anggota tim" },
  {
    prefix: "/pegawai",
    title: "Pegawai",
    description: "Database pegawai organisasi",
    detail: ["Detail Pegawai", "Informasi detail profil dan kinerja pegawai"],
  },
  { prefix: "/bahan", title: "Bahan", description: "Tautan, dokumen, dan informasi penting unit kerja", ownHeader: true },
  { prefix: "/kotak-masuk", title: "Kotak Masuk", description: "Surel kantor untuk dibaca di Kinara", ownHeader: true },
  {
    prefix: "/capaian",
    title: "Capaian Kinerja",
    description: "Pantau dan evaluasi capaian kinerja organisasi dan pegawai",
    ownHeader: true,
  },
  {
    prefix: "/integrasi/kipapp",
    title: "Integrasi KIPAPP",
    description: "Kelola jembatan ekstensi dan sinkronisasi data KIPAPP",
    ownHeader: true,
  },
  {
    prefix: "/integrasi/whatsapp",
    title: "WhatsApp Gagal",
    description: "Pemberitahuan WhatsApp yang tidak sampai ke pegawai",
  },
  { prefix: "/delegasi-tugas", title: "Delegasi Tugas", description: "", ownHeader: true },
];

interface PageTitle {
  title: string;
  description: string;
  ownHeader: boolean;
}

/** Judul halaman menurut path; `null` bila halaman menggambar seluruh kepalanya sendiri (mis. Laporan Bulanan). */
function pageTitle(pathname: string): PageTitle | null {
  const entry = PAGE_TITLES.find(({ prefix }) => pathname.startsWith(prefix));
  if (!entry) return null;
  const ownHeader = entry.ownHeader ?? false;
  if (entry.detail && pathname !== entry.prefix) {
    return { title: entry.detail[0], description: entry.detail[1], ownHeader };
  }
  return { title: entry.title, description: entry.description, ownHeader };
}

/** Kepala halaman di atas konten; dulu berada di topbar sebelum kotak cari pindah ke kiri. */
function PageTitleHeader({ page }: { page: PageTitle | null }) {
  if (!page) return null;
  if (page.ownHeader) return <h1 className="sr-only">{page.title}</h1>;
  return (
    <div className="mb-6 min-w-0">
      <h1 className="text-xl font-semibold text-foreground">{page.title}</h1>
      {page.description ? <p className="mt-0.5 text-sm text-content-secondary">{page.description}</p> : null}
    </div>
  );
}

function renderNavLink(item: AppSidebarNavItem, children: React.ReactNode) {
  return <Link href={item.href ?? "#"}>{children}</Link>;
}

function KinaraLogo({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <>
        <KinaraMark className="h-9 w-9 text-sidebar-foreground" />
        <span className="sr-only">Kinara</span>
      </>
    );
  }
  return (
    <div className="overflow-hidden whitespace-nowrap">
      <KinaraWordmark className="h-6 text-sidebar-foreground" />
      <p className="mt-1 text-sidebar-muted text-[11px] leading-tight">Capaian Kinerja Pegawai</p>
    </div>
  );
}

function initialsOf(name: string | null | undefined) {
  if (!name) return "??";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

function AccountFooter({ collapsed }: { collapsed: boolean }) {
  const { data: session } = useSession();
  const unitKerja = session?.user?.pegawai?.unitKerja?.name || "Unit Kerja";
  const logout = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      // URL tujuan dari signOut dibentuk server (AUTH_URL atau alamat bind), yang
      // belum tentu bisa dibuka browser; pindah halaman dengan path relatif.
      onClick={async () => {
        await signOut({ redirect: false });
        // Muat ulang penuh, bukan router.push: cache data pengguna lama ikut terbuang.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login");
      }}
      aria-label="Keluar"
      className="size-8 text-sidebar-muted hover:bg-white/10 hover:text-sidebar-foreground"
    >
      <LogOut className="h-4 w-4" />
    </Button>
  );

  return (
    <SidebarAccount
      name={session?.user?.name || "Memuat..."}
      initials={initialsOf(session?.user?.name)}
      roleLabel={session?.user?.pegawai?.jabatan || undefined}
      collapsed={collapsed}
      leading={
        collapsed ? null : (
          <p className="flex items-center gap-2 px-2 text-xs text-sidebar-muted">
            <Building2 className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{unitKerja}</span>
          </p>
        )
      }
      actions={logout}
      collapsedActions={logout}
    />
  );
}

interface AppShellProps {
  children: React.ReactNode;
  /** Status ketua tim dari server; mengisi cache React Query sejak render pertama. */
  initialIsKetuaTim?: boolean;
  /** Feature switch Kotak Masuk dari server; menu tampil hanya bila konfigurasi IMAP lengkap. */
  kotakMasukEnabled?: boolean;
}

/** Komponen: AppShell. */
export function AppShell({ children, initialIsKetuaTim, kotakMasukEnabled = false }: AppShellProps) {
  const pathname = usePathname() || "";
  const { data: session } = useSession();
  const { isKetuaTim, isKetuaTimPending } = useIsKetuaTim(initialIsKetuaTim);
  const role = session?.user?.pegawai?.role;

  // Grup baru dirender setelah status ketua tim diketahui, supaya menu tidak berkedip.
  const groups = useMemo(
    () => (session && !isKetuaTimPending ? buildNavGroups(role, isKetuaTim, { kotakMasuk: kotakMasukEnabled }) : []),
    [session, isKetuaTimPending, role, isKetuaTim, kotakMasukEnabled],
  );

  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    setCollapsed(localStorage.getItem(SIDEBAR_STORAGE_KEY) === "false");
  }, []);
  const handleCollapsedChange = (next: boolean) => {
    setCollapsed(next);
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(!next));
  };

  const page = pageTitle(pathname);

  return (
    <RegistryAppShell
      groups={groups}
      activeId={findActiveNavId(pathname, groups)}
      collapsed={collapsed}
      onCollapsedChange={handleCollapsedChange}
      renderLink={renderNavLink}
      logo={<KinaraLogo />}
      collapsedLogo={<KinaraLogo compact />}
      sidebarFooter={<AccountFooter collapsed={collapsed} />}
      mobileSidebarFooter={<AccountFooter collapsed={false} />}
      topbarStart={<GlobalSearch navGroups={groups} />}
      topbarEnd={<TopbarActions readOnly={!session || isAuditor(session)} />}
      mainClassName="px-6 lg:px-8 py-6 lg:py-8"
    >
      <PageTitleHeader page={page} />
      {children}
    </RegistryAppShell>
  );
}
