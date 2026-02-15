"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Target,
  CheckCircle2,
  FileText,
  FolderKanban,
  ListTodo,
  Users2,
  TrendingUp,
  Building2,
  LogOut,
  UserCog,
  FileEdit,
  Award,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { cn } from "@/shared/utils/cn";
import { ScrollArea } from "@/presentation/components/ui/scroll-area";
import { Separator } from "@/presentation/components/ui/separator";
import { useEffect, useState } from "react";

// Helper function to build navigation based on roles
function buildNavGroups(isPPK: boolean, isAdminHR: boolean, isKetuaTim: boolean) {
  const groups = [];

  // Overview - Everyone
  groups.push({
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  });

  // Perencanaan - PPK and Ketua Tim only
  if (isPPK || isKetuaTim) {
    const perencanaanItems = [];

    // RK-JPT and IKI-JPT - PPK only
    if (isPPK) {
      perencanaanItems.push(
        { href: "/rk-jpt", label: "RK JPT", icon: Target },
        { href: "/iki-jpt", label: "IKI JPT", icon: Target },
      );
    }

    // RK Ketua, Rencana Kinerja, Proyek - PPK and Ketua Tim
    if (isPPK || isKetuaTim) {
      perencanaanItems.push(
        { href: "/rk-ketua", label: "RK Ketua", icon: FileText },
        { href: "/rencana-kinerja", label: "Rencana Kinerja", icon: CheckCircle2 },
        { href: "/proyek", label: "Proyek", icon: FolderKanban }
      );
    }

    if (perencanaanItems.length > 0) {
      groups.push({
        label: "Perencanaan",
        items: perencanaanItems,
      });
    }
  }

  // Pelaksanaan - Everyone
  groups.push({
    label: "Pelaksanaan",
    items: [
      { href: "/rk-anggota", label: "RK Anggota", icon: FileEdit },
      { href: "/iki-anggota", label: "IKI Anggota", icon: Award },
      { href: "/task", label: "Task Saya", icon: ListTodo },
      { href: "/tim", label: "Tim", icon: Users2 },
    ],
  });

  // Monitoring - Everyone
  groups.push({
    label: "Monitoring",
    items: [
      { href: "/capaian", label: "Capaian", icon: TrendingUp },
    ],
  });

  // Admin - PPK and ADMIN_HR only
  if (isPPK || isAdminHR) {
    groups.push({
      label: "Admin",
      items: [
        { href: "/pegawai", label: "Pegawai", icon: UserCog },
      ],
    });
  }

  return groups;
}

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [isKetuaTim, setIsKetuaTim] = useState(false);
  const [navGroups, setNavGroups] = useState<Array<{
    label: string;
    items: Array<{
      href: string;
      label: string;
      icon: any;
    }>;
  }>>([]);

  // Get user roles
  const isPPK = session?.user?.organizations?.[0]?.role === "PPK";
  const isAdminHR = session?.user?.organizations?.[0]?.role === "ADMIN_HR";
  const pegawaiId = session?.user?.pegawai?.id;

  // Fetch if user is Ketua Tim
  useEffect(() => {
    async function checkKetuaTim() {
      if (!pegawaiId) {
        setIsKetuaTim(false);
        return;
      }

      try {
        const response = await fetch('/api/v1/anggota-tim/check-ketua');
        if (response.ok) {
          const data = await response.json();
          setIsKetuaTim(data.isKetuaTim);
        }
      } catch (error) {
        console.error("Error checking Ketua Tim status:", error);
        setIsKetuaTim(false);
      }
    }

    checkKetuaTim();
  }, [pegawaiId]);

  // Build navigation groups based on roles
  useEffect(() => {
    const groups = buildNavGroups(isPPK, isAdminHR, isKetuaTim);
    setNavGroups(groups);
  }, [isPPK, isAdminHR, isKetuaTim]);

  const initials = session?.user?.name
    ? session.user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "??";

  return (
    <aside className="hidden lg:flex w-[260px] bg-navy-950 flex-col shrink-0 h-screen sticky top-0">
      {/* Logo */}
      <div className="p-6 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-600 flex items-center justify-center">
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 4h14M3 8h10M3 12h14M3 16h8"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div>
            <span className="text-white font-bold text-lg tracking-tight">
              CaKEP
            </span>
            <p className="text-navy-400 text-[11px] leading-tight">
              Capaian Kinerja Pegawai
            </p>
          </div>
        </div>
      </div>

      {/* Unit Kerja Info */}
      <div className="px-4 mb-4">
        <div className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-navy-900/60 text-sm text-navy-200">
          <Building2 className="h-4 w-4 text-navy-400 shrink-0" />
          <span className="truncate">
            {session?.user?.pegawai?.unitKerja?.name || "Unit Kerja"}
          </span>
        </div>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3">
        <nav className="space-y-6" aria-label="Menu utama">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider text-navy-600">
                {group.label}
              </p>
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" &&
                    pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors",
                      isActive
                        ? "text-white bg-white/10"
                        : "text-navy-300 hover:text-navy-100 hover:bg-white/[0.06]"
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-amber-600" />
                    )}
                    <item.icon className="h-[18px] w-[18px] shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* User */}
      <div className="p-4 border-t border-navy-900">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-8 h-8 rounded-full bg-amber-600/20 flex items-center justify-center text-amber-500 text-sm font-semibold">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-navy-100 truncate">
              {session?.user?.name || "Loading..."}
            </p>
            <p className="text-[11px] text-navy-500 truncate">
              {session?.user?.pegawai?.jabatan || ""}
            </p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="p-1.5 rounded-lg hover:bg-navy-900/60 text-navy-500 hover:text-navy-300 transition-colors"
            aria-label="Keluar"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
