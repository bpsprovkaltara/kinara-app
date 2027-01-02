/**
 * Modul: Navigasi kerangka aplikasi.
 * Tanggung jawab: satu sumber entri sidebar per peran, dipakai rail desktop
 * dan sheet mobile AppShell sekaligus.
 */

import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileEdit,
  FileText,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  Mail,
  MessageCircleWarning,
  Paperclip,
  Plug,
  Target,
  TrendingUp,
  UserCog,
  UserPlus,
  Users2,
} from "lucide-react";
import { isAuditor } from "@/application/policies/role-policy";
import type { AppSidebarNavGroup } from "@/presentation/components/registry-ui/app-sidebar";
import { AKTIVITAS_SAYA_PATH, landingPathForRole, RINGKASAN_PATH } from "@/shared/utils/landing-path";
import { hasKepalaRights, isSuperAdminRole } from "@/shared/constants/role.constants";

type Entry = { href: string; label: string; icon: typeof LayoutDashboard };

const toGroup = (title: string, entries: Entry[]): AppSidebarNavGroup => ({
  title,
  items: entries.map(({ href, label, icon: Icon }) => ({ id: href, href, label, icon: <Icon /> })),
});

/**
 * Grup navigasi menurut `Pegawai.role` dan status ketua tim.
 * Urutan mengikuti frekuensi pakai: kerja harian dulu, perencanaan periode,
 * lalu pemantauan dan admin. Halaman pertama setelah login berada paling atas.
 */
export function buildNavGroups(
  role: string | undefined,
  isKetuaTim: boolean,
  options: { kotakMasuk?: boolean; skpSaya?: boolean } = {},
): AppSidebarNavGroup[] {
  const isKepala = hasKepalaRights(role);
  const readOnly = isAuditor({ user: { pegawai: { role } } });
  const isUmum = role === "UMUM";
  // Ketua Tim dibaca dari keanggotaan tim aktif (ADR 0010), bukan dari role.
  const isPerencana = isKepala || isUmum || isKetuaTim;

  const ringkasan: Entry = { href: RINGKASAN_PATH, label: "Ringkasan", icon: LayoutDashboard };
  const aktivitasSaya: Entry = { href: AKTIVITAS_SAYA_PATH, label: "Aktivitas Saya", icon: ListTodo };
  const kerjaHarian: Entry[] = [
    // Sinkron SKP menulis ke Kinara, jadi disembunyikan untuk AUDITOR.
    ...(options.skpSaya && !readOnly ? [{ href: "/skp", label: "SKP Saya", icon: ClipboardCheck }] : []),
    ...(isKetuaTim && !readOnly ? [{ href: "/delegasi-tugas", label: "Delegasi Tugas", icon: UserPlus }] : []),
    { href: "/bahan", label: "Bahan", icon: Paperclip },
    // Kotak Masuk butuh koneksi tulis (kata sandi surel), jadi disembunyikan untuk AUDITOR.
    ...(options.kotakMasuk && !readOnly ? [{ href: "/kotak-masuk", label: "Kotak Masuk", icon: Mail }] : []),
  ];
  const mulaiDiAktivitas = landingPathForRole(role) === AKTIVITAS_SAYA_PATH;

  const groups = [
    toGroup(
      "Kerja Saya",
      mulaiDiAktivitas
        ? [aktivitasSaya, ...kerjaHarian, ringkasan]
        : [ringkasan, aktivitasSaya, ...kerjaHarian],
    ),
    toGroup("Rencana Kerja", [
      ...(isPerencana ? [{ href: "/proyek", label: "Proyek", icon: FolderKanban }] : []),
      { href: "/kegiatan", label: "Kegiatan", icon: ClipboardList },
      { href: "/rk-anggota", label: "RK Anggota", icon: FileEdit },
    ]),
  ];

  if (isPerencana) {
    groups.push(
      toGroup("Perencanaan", [
        ...(isKepala || isKetuaTim ? [{ href: "/iku", label: "IKU", icon: Target }] : []),
        { href: "/tim", label: "Tim", icon: Users2 },
        { href: "/rk-ketua", label: "RK Ketua", icon: FileText },
        { href: "/rencana-kinerja", label: "Rencana Kinerja", icon: CheckCircle2 },
      ]),
      toGroup("Monitoring", [
        ...(isKepala || isUmum || isKetuaTim ? [{ href: "/capaian", label: "Capaian", icon: TrendingUp }] : []),
        { href: "/laporan-bulanan", label: "Laporan Bulanan", icon: BarChart3 },
      ]),
    );
  }

  if (isKepala || isUmum) {
    groups.push(
      toGroup("Admin", [
        { href: "/pegawai", label: "Pegawai", icon: UserCog },
        { href: "/integrasi/kipapp", label: "Integrasi KIPAPP", icon: Plug },
        ...(isSuperAdminRole(role) ? [{ href: "/integrasi/whatsapp", label: "WhatsApp Gagal", icon: MessageCircleWarning }] : []),
      ]),
    );
  }

  return groups;
}

/** Entri aktif: href yang sama, atau awalan terpanjang; `/dashboard` hanya cocok persis. */
export function findActiveNavId(pathname: string, groups: AppSidebarNavGroup[]): string | undefined {
  const hrefs = groups.flatMap((group) => group.items.map((item) => item.id));
  return hrefs
    .filter((href) => pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
}
