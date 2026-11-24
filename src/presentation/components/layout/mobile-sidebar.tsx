"use client";


/**
 * Modul: Komponen: mobile-sidebar.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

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
  FileEdit,
  UserCog,
  ClipboardList,
  Paperclip,
  UserPlus,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { cn } from "@/shared/utils/cn";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/presentation/components/registry-ui/sheet";
import { ScrollArea } from "@/presentation/components/registry-ui/scroll-area";
import { useMemo } from "react";
import { useIsKetuaTim } from "@/presentation/hooks/use-anggota-tim";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";

interface MobileSidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Komponen: MobileSidebar. */
export function MobileSidebar({ open, onOpenChange }: MobileSidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const role = session?.user?.pegawai?.role;
  const { isKetuaTim, isKetuaTimPending } = useIsKetuaTim();

  const navGroups = useMemo(() => {
    const groups = [];
    const isPPK = role === "PPK";
    const isAtasan = role === "ATASAN";
    const isAdminHR = role === "ADMIN_HR";

    groups.push({
      label: "Overview",
      items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
    });

    if (isPPK || isAtasan || isAdminHR || isKetuaTim) {
      const perencanaanItems = [];
      if (isPPK || isKetuaTim) {
        perencanaanItems.push({ href: "/iku", label: "IKU", icon: Target });
      }
      perencanaanItems.push(
        { href: "/tim", label: "Tim", icon: Users2 },
        { href: "/rk-ketua", label: "RK Ketua", icon: FileText },
        { href: "/proyek", label: "Proyek", icon: FolderKanban },
        {
          href: "/rencana-kinerja",
          label: "Rencana Kinerja",
          icon: CheckCircle2,
        },
      );
      groups.push({ label: "Perencanaan", items: perencanaanItems });
    }

    groups.push({
      label: "Pelaksanaan",
      items: [
        { href: "/rk-anggota", label: "RK Anggota", icon: FileEdit },
        { href: "/kegiatan", label: "Kegiatan", icon: ClipboardList },
        { href: "/bahan", label: "Bahan", icon: Paperclip },
      ],
    });

    groups.push({
      label: "Aktivitas Saya",
      items: [
        ...(isKetuaTim
          ? [{ href: "/delegasi-tugas", label: "Delegasi Tugas", icon: UserPlus }]
          : []),
        { href: "/task", label: "Aktivitas Saya", icon: ListTodo },
      ],
    });

    if (isPPK || isAtasan || isAdminHR) {
      groups.push({
        label: "Monitoring",
        items: [{ href: "/capaian", label: "Capaian", icon: TrendingUp }],
      });
    }

    if (isPPK || isAdminHR) {
      groups.push({
        label: "Admin",
        items: [{ href: "/pegawai", label: "Pegawai", icon: UserCog }],
      });
    }

    return groups;
  }, [role, isKetuaTim]);

  const initials = session?.user?.name
    ? session.user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "??";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[260px] bg-navy-950 border-navy-900 p-0 flex flex-col"
      >
        <SheetHeader className="p-6 pb-4">
          <SheetTitle className="flex items-center gap-3">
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
                Kinara
              </span>
              <p className="text-navy-400 text-[11px] leading-tight font-normal">
                Capaian Kinerja Pegawai
              </p>
            </div>
          </SheetTitle>
        </SheetHeader>

        {/* Unit Kerja Info */}
        <div className="px-4 mb-4">
          <div className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-navy-900/60 text-sm text-navy-200">
            <Building2 className="h-4 w-4 text-navy-400 shrink-0" />
            <span className="truncate">
              {session?.user?.pegawai?.unitKerja?.name || "Unit Kerja"}
            </span>
          </div>
        </div>

        <ScrollArea className="flex-1 px-3">
          <nav className="space-y-6" aria-label="Menu utama">
            {isKetuaTimPending ? (
              Array.from({ length: 4 }).map((_, groupIndex) => (
                <div key={groupIndex}>
                  <Skeleton className="h-3 w-20 mx-3 mb-2 bg-white/10" />
                  <div className="space-y-1">
                    {Array.from({ length: groupIndex === 1 ? 5 : 3 }).map((__, itemIndex) => (
                      <div key={itemIndex} className="flex items-center gap-3 px-4 py-2.5 rounded-lg">
                        <Skeleton className="h-[18px] w-[18px] rounded bg-white/10" />
                        <Skeleton className="h-4 w-28 bg-white/10" />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              navGroups.map((group) => (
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
                      onClick={() => onOpenChange(false)}
                      className={cn(
                        "relative flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors",
                        isActive
                          ? "text-white bg-white/10"
                          : "text-navy-300 hover:text-navy-100 hover:bg-white/[0.06]",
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
              ))
            )}
          </nav>
        </ScrollArea>

        {/* User */}
        <div className="p-4 border-t border-navy-900 mt-auto">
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
      </SheetContent>
    </Sheet>
  );
}
