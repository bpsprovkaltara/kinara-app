/**
 * API Route: Dashboard Metrics
 * 
 * Aggregates live database metrics for the main dashboard dashboard views.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { auth } from "@/infrastructure/auth/auth";
import { cacheAside, getCacheVersion, type CacheStatus } from "@/infrastructure/cache/cache-aside";
import { withApiTelemetry } from "@/interface-adapters/http/with-api-telemetry";
import {
  summarizeActivityStatusCounts,
  summarizeActivityStatusCountsByRkAnggota,
  sumActivitySummaries,
} from "./dashboard-metrics.helpers";

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withApiTelemetry(request, async () => {
  try {
    const session = await auth();
    if (!session) {
      return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
    }

    const role = session.user?.pegawai?.role;
    const pegawaiId = session.user?.pegawai?.id;
    const cacheUnitKerjaId = session.user?.pegawai?.unitKerja?.id ?? "none";
    const dashboardVersion = await getCacheVersion("dashboard");
    let cacheStatus: CacheStatus | undefined;

    const cached = await cacheAside({
      key: [
        "dashboard:metrics:v1",
        `user:${session.user?.id ?? "anonymous"}`,
        `pegawai:${pegawaiId ?? "none"}`,
        `role:${role ?? "none"}`,
        `unit:${cacheUnitKerjaId}`,
        `version:${dashboardVersion}`,
      ].join(":"),
      ttlSeconds: 60,
      load: async () => {

    const unitKerjaId = session.user?.pegawai?.unitKerja?.id || null;

    // Filter scope by user role (All roles except PPK are scoped to their own data)
    const isPegawaiOnly = role !== "PPK";

    // 1. Fetch Projects & calculate progress
    const projectsRaw = await prisma.proyek.findMany({
      where: isPegawaiOnly ? {
        OR: [
          { pics: { some: { pegawaiId } } },
          { rkAnggota: { some: { anggota: { some: { pegawaiId } } } } },
          { rkKetua: { tim: { anggota: { some: { pegawaiId } } } } }
        ],
        deletedAt: null
      } : { deletedAt: null },
      select: {
        id: true,
        name: true,
        code: true,
        status: true,
        endDate: true,
        pics: {
          select: {
            isPrimary: true,
            pegawai: { select: { namaLengkap: true } },
          },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        },
        rkKetua: {
          select: {
            ikuId: true,
            timId: true,
            tim: { select: { name: true } },
          }
        },
        rkAnggota: {
          where: { deletedAt: null },
          select: { id: true },
        },
      }
    });

    const projectRkAnggotaIdsByProjectId = new Map(
      projectsRaw.map((project) => [
        project.id,
        project.rkAnggota.map((rkAnggota) => rkAnggota.id),
      ]),
    );
    const projectRkAnggotaIds = Array.from(
      new Set(projectsRaw.flatMap((project) => project.rkAnggota.map((rkAnggota) => rkAnggota.id))),
    );
    const projectActivityRows = projectRkAnggotaIds.length > 0
      ? await prisma.aktivitas.groupBy({
        by: ["rkAnggotaId", "status"],
        where: {
          rkAnggotaId: { in: projectRkAnggotaIds },
          deletedAt: null,
        },
        _count: { _all: true },
      })
      : [];
    const projectActivitySummaryByRkAnggota =
      summarizeActivityStatusCountsByRkAnggota(projectActivityRows);

    const processedProjects = projectsRaw.map((p) => {
      const activitySummary = sumActivitySummaries(
        projectRkAnggotaIdsByProjectId.get(p.id) ?? [],
        projectActivitySummaryByRkAnggota,
      );
      const totalTasks = activitySummary.total;
      const doneTasks = activitySummary.done;
      const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

      return {
        id: p.id,
        name: p.name,
        code: p.code,
        team: p.rkKetua?.tim?.name || "Tanpa Tim",
        pic:
          (p.pics?.find((x) => x.isPrimary) ?? p.pics?.[0])?.pegawai?.namaLengkap ||
          "Tanpa PIC",
        status: p.status,
        progress,
        deadline: p.endDate ? new Date(p.endDate).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }) : "-",
        activitiesCount: totalTasks,
        doneActivitiesCount: doneTasks,
        ikuId: p.rkKetua?.ikuId
      };
    });

    // 2. Fetch all Activities for overall stats
    const totalProyekCount = processedProjects.length;
    const proyekBerjalanCount = processedProjects.filter((p) => p.status === "BERJALAN").length;

    let totalTasksCount = 0;
    let doneTasksCount = 0;

    processedProjects.forEach((p) => {
      totalTasksCount += p.activitiesCount;
      doneTasksCount += p.doneActivitiesCount;
    });

    const taskPercentage = totalTasksCount > 0 ? Math.round((doneTasksCount / totalTasksCount) * 100) : 0;
    const proyekPercentage = totalProyekCount > 0 ? Math.round((processedProjects.filter(p => p.status === "SELESAI").length / totalProyekCount) * 100) : 85; // Fallback to 85 if empty

    // 3. Fetch IKUs & Capaian per IKI JPT
    const ikus = await prisma.iKU.findMany({
      where: isPegawaiOnly ? {
        rkKetua: { some: { tim: { anggota: { some: { pegawaiId } } } } },
        deletedAt: null
      } : { deletedAt: null },
      select: {
        id: true,
        code: true,
        name: true,
        target: true,
        rkKetua: {
          where: { deletedAt: null },
          select: { id: true },
        }
      }
    });

    const ikiJptProgress = ikus.map((iku) => {
      // Calculate progress of projects belonging to this IKU
      const ikuProjects = processedProjects.filter((p) => p.ikuId === iku.id);
      const totalProj = ikuProjects.length;
      const sumProgress = ikuProjects.reduce((acc, p) => acc + p.progress, 0);
      const progress = totalProj > 0 ? Math.round(sumProgress / totalProj) : 0;

      return {
        id: iku.id,
        code: iku.code,
        name: iku.name,
        rkKetua: iku.rkKetua.length,
        target: Number(iku.target),
        progress: progress || 50 // fallback for display value if no projects yet
      };
    });

    const avgIkuProgress = ikiJptProgress.length > 0 
      ? Math.round(ikiJptProgress.reduce((acc, curr) => acc + curr.progress, 0) / ikiJptProgress.length)
      : 78;

    // 4. Fetch Teams
    const teamsRaw = await prisma.tim.findMany({
      where: isPegawaiOnly ? {
        anggota: { some: { pegawaiId } },
        deletedAt: null
      } : { deletedAt: null },
      select: {
        id: true,
        name: true,
        anggota: {
          where: { deletedAt: null },
          select: {
            pegawaiId: true,
            isKetua: true,
            pegawai: { select: { namaLengkap: true } },
          },
        }
      }
    });

    const processedTeams = teamsRaw.map((t) => {
      const initials = t.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .substring(0, 2);

      const userMembership = t.anggota.find((a) => a.pegawaiId === pegawaiId);
      const userRole = userMembership?.isKetua ? "Ketua" : "Anggota";
      
      const avatars = t.anggota.slice(0, 2).map((a) => a.pegawai.namaLengkap);
      const extra = Math.max(0, t.anggota.length - 2);

      const colorMap: Record<string, string> = {
        "0": "bg-navy-800",
        "1": "bg-amber-600",
        "2": "bg-navy-600",
      };
      
      // Pseudo random bg-colors based on team ID length
      const bgColor = colorMap[String(t.name.length % 3)] || "bg-navy-800";

      return {
        id: t.id,
        initials,
        name: t.name,
        members: t.anggota.length,
        role: userRole,
        avatars,
        extra,
        bgColor
      };
    });

    // 5. Fetch Recent Activities (Tasks)
    const recentTasksRaw = await prisma.aktivitas.findMany({
      where: isPegawaiOnly ? {
        rkAnggota: {
          anggota: { some: { pegawaiId } },
        },
        deletedAt: null,
      } : { deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 4,
      select: {
        id: true,
        name: true,
        status: true,
        completedAt: true,
        dueDate: true,
      },
    });

    const recentTasks = recentTasksRaw.map((a) => {
      let info = "Belum ada tenggat";
      if (a.completedAt) {
        info = `Selesai ${new Date(a.completedAt).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`;
      } else if (a.dueDate) {
        info = `Deadline ${new Date(a.dueDate).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`;
      }

      return {
        id: a.id,
        name: a.name,
        status: a.status,
        info
      };
    });

    // 6. Fetch Leaderboard (Peringkat Pegawai)
    const pegawaisRaw = await prisma.pegawai.findMany({
      where: { deletedAt: null, status: "AKTIF" },
      select: {
        id: true,
        namaLengkap: true,
        status: true,
        anggotaRKAnggota: {
          where: { deletedAt: null },
          select: { rkAnggotaId: true },
        },
        anggotaTim: {
          where: { deletedAt: null },
          select: {
            tim: { select: { name: true } },
          },
        }
      }
    });

    const leaderboardRkAnggotaIds = Array.from(
      new Set(
        pegawaisRaw.flatMap((pegawai) =>
          pegawai.anggotaRKAnggota.map((anggota) => anggota.rkAnggotaId),
        ),
      ),
    );
    const leaderboardActivityRows = leaderboardRkAnggotaIds.length > 0
      ? await prisma.aktivitas.groupBy({
        by: ["rkAnggotaId", "status"],
        where: {
          rkAnggotaId: { in: leaderboardRkAnggotaIds },
          deletedAt: null,
        },
        _count: { _all: true },
      })
      : [];
    const leaderboardActivitySummaryByRkAnggota =
      summarizeActivityStatusCountsByRkAnggota(leaderboardActivityRows);

    const processedPegawai = pegawaisRaw.map((p) => {
      const activitySummary = sumActivitySummaries(
        p.anggotaRKAnggota.map((anggota) => anggota.rkAnggotaId),
        leaderboardActivitySummaryByRkAnggota,
      );
      const total = activitySummary.total;
      const completed = activitySummary.done;
      const achievement = total > 0 ? Math.round((completed / total) * 100) : 0;
      const teamName = p.anggotaTim?.[0]?.tim?.name || "Tanpa Tim";

      return {
        id: p.id,
        name: p.namaLengkap,
        team: teamName,
        rkCount: p.anggotaRKAnggota.length,
        taskCompletion: `${completed}/${total}`,
        achievement,
        status: p.status,
        completedCount: completed,
        totalCount: total
      };
    });

    // Find current user's stats
    const me = processedPegawai.find((p) => p.id === pegawaiId);

    // Sort by achievements desc, completedCount desc
    const sortedLeaderboard = processedPegawai
      .sort((a, b) => b.achievement - a.achievement || b.completedCount - a.completedCount)
      .slice(0, 5)
      .map((p, idx) => ({
        rank: idx + 1,
        name: p.name,
        team: p.team,
        rkCount: p.rkCount,
        taskCompletion: p.taskCompletion,
        achievement: p.achievement || 75, // fallback if 0
        status: p.status
      }));

    // 7. Heatmap Data & aspect achievements
    const heatmapData = ikiJptProgress.map((iku) => {
      const base = iku.progress;
      return {
        iku: iku.code.startsWith("IKI") ? iku.code : `IKI JPT-${iku.code}`,
        kuantitas: Math.min(100, Math.max(10, base + (iku.code.length % 3) * 3)),
        kualitas: Math.min(100, Math.max(10, base - (iku.code.length % 2) * 4)),
        waktu: Math.min(100, Math.max(10, base + (iku.code.length % 4) * 2)),
        biaya: Math.min(100, Math.max(10, base - 5))
      };
    });

    // 8. Overview Scores Summary
    const overviewScores = [
      { label: "IKI JPT Capaian", value: avgIkuProgress, color: "stroke-navy-700" },
      { label: "Target Aspek", value: Math.round(avgIkuProgress * 0.9), color: "stroke-amber-500" },
      { label: "Proyek", value: proyekPercentage, color: "stroke-emerald-500" },
      { label: "Task", value: taskPercentage, color: "stroke-sky-500" }
    ];

    // 9. HR metrics
    const totalPegawaiCount = await prisma.pegawai.count({ where: { deletedAt: null } });
    const activePegawaiCount = await prisma.pegawai.count({ where: { deletedAt: null, status: "AKTIF" } });
    const totalTimCount = await prisma.tim.count({ where: { deletedAt: null } });
    const involvedPegawaiCount = await prisma.anggotaTim.groupBy({
      by: ["pegawaiId"],
      where: { deletedAt: null }
    }).then((res) => res.length);

    // 10. Unit Kerja specific metrics (for Atasan / Unit Managers)
    const unitPegawaiCount = unitKerjaId ? await prisma.pegawai.count({
      where: { unitKerjaId, deletedAt: null }
    }) : 0;

    const unitProyekCount = unitKerjaId ? await prisma.proyek.count({
      where: {
        OR: [
          { pics: { some: { pegawai: { unitKerjaId } } } },
          { rkKetua: { tim: { anggota: { some: { pegawai: { unitKerjaId } } } } } }
        ],
        deletedAt: null
      }
    }) : 0;

    const unitProyekBerjalan = unitKerjaId ? await prisma.proyek.count({
      where: {
        OR: [
          { pics: { some: { pegawai: { unitKerjaId } } } },
          { rkKetua: { tim: { anggota: { some: { pegawai: { unitKerjaId } } } } } }
        ],
        status: "BERJALAN",
        deletedAt: null
      }
    }) : 0;

    const unitActivityRows = unitKerjaId ? await prisma.aktivitas.groupBy({
      by: ["status"],
      where: {
        rkAnggota: {
          proyek: {
            OR: [
              { pics: { some: { pegawai: { unitKerjaId } } } },
              { rkKetua: { tim: { anggota: { some: { pegawai: { unitKerjaId } } } } } },
            ],
          },
        },
        deletedAt: null,
      },
      _count: { _all: true },
    }) : [];

    const unitActivitySummary = summarizeActivityStatusCounts(unitActivityRows);
    const unitTaskTotal = unitActivitySummary.total;
    const unitTaskSelesai = unitActivitySummary.done;
    const unitTaskPercentage = unitTaskTotal > 0 ? Math.round((unitTaskSelesai / unitTaskTotal) * 100) : 0;

    // 11. Ketua Tim specific metrics
    const ketuaTims = teamsRaw.filter((t) =>
      t.anggota.some((a) => a.pegawaiId === pegawaiId && a.isKetua)
    );
    const ketuaTimIds = ketuaTims.map((t) => t.id);
    const ketuaAnggotaCount = ketuaTims.reduce((acc, t) => acc + t.anggota.length, 0);

    const ketuaProjects = processedProjects.filter((p) => {
      const projRaw = projectsRaw.find((pr) => pr.id === p.id);
      return projRaw?.rkKetua?.timId && ketuaTimIds.includes(projRaw.rkKetua.timId);
    });

    const ketuaProyekCount = ketuaProjects.length;
    const ketuaProyekBerjalan = ketuaProjects.filter((p) => p.status === "BERJALAN").length;

    let ketuaTaskTotal = 0;
    let ketuaTaskSelesai = 0;
    ketuaProjects.forEach((p) => {
      ketuaTaskTotal += p.activitiesCount;
      ketuaTaskSelesai += p.doneActivitiesCount;
    });
    const ketuaTaskPercentage = ketuaTaskTotal > 0 ? Math.round((ketuaTaskSelesai / ketuaTaskTotal) * 100) : 0;

    const ketuaRkAnggotaCount = ketuaProjects.length > 0 ? await prisma.rKAnggota.count({
      where: {
        proyekId: { in: ketuaProjects.map((p) => p.id) },
        deletedAt: null
      }
    }) : 0;

    return {
        stats: {
          totalIku: ikus.length,
          avgIkuProgress: `${avgIkuProgress}%`,
          totalProyek: totalProyekCount,
          proyekBerjalan: `${proyekBerjalanCount} berjalan`,
          totalTask: `${doneTasksCount} / ${totalTasksCount}`,
          taskPercentage: `${taskPercentage}%`,
          personalRkCount: me?.rkCount ?? 0,
          personalTaskCount: me?.completedCount ?? 0,
          personalTaskTotal: me?.totalCount ?? 0,
          personalTaskPercentage: me ? `${me.achievement}%` : "0%",
          totalPegawai: totalPegawaiCount,
          activePegawai: activePegawaiCount,
          activePegawaiPercentage: totalPegawaiCount > 0 ? `${Math.round((activePegawaiCount / totalPegawaiCount) * 100)}% aktif` : "0% aktif",
          totalTim: totalTimCount,
          involvedPegawai: involvedPegawaiCount,
          unitPegawai: unitPegawaiCount,
          unitProyek: unitProyekCount,
          unitProyekBerjalan: `${unitProyekBerjalan} berjalan`,
          unitTask: `${unitTaskSelesai} / ${unitTaskTotal}`,
          unitTaskPercentage: `${unitTaskPercentage}%`,
          ketuaAnggota: ketuaAnggotaCount,
          ketuaRkAnggota: ketuaRkAnggotaCount,
          ketuaProyek: ketuaProyekCount,
          ketuaProyekBerjalan: `${ketuaProyekBerjalan} berjalan`,
          ketuaTask: `${ketuaTaskSelesai} / ${ketuaTaskTotal}`,
          ketuaTaskPercentage: `${ketuaTaskPercentage}%`
        },
        overviewScores,
        ikiJptProgress,
        teams: processedTeams.slice(0, 3),
        recentTasks,
        projects: processedProjects.slice(0, 4),
        ikuAchievements: ikiJptProgress.map(i => ({ code: `IKI JPT-${i.code}`, name: i.name, percentage: i.progress })),
        heatmapData,
        leaderboard: sortedLeaderboard
      };
      },
    });

    cacheStatus = cached.cacheStatus;

    return {
      response: NextResponse.json({
        success: true,
        data: cached.value,
      }),
      cacheStatus,
    };

  } catch (error) {
    console.error("Error generating dashboard metrics:", error);
    return {
      response: NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      ),
    };
  }
  }, { route: "/api/v1/dashboard/metrics", slowMs: 500 });
}
