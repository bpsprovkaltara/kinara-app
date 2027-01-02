/**
 * Modul: Use Case: GetDashboardMetrics
 * Tanggung jawab: Mengagregasi seluruh metrik dashboard dari berbagai query
 *   repository menjadi satu payload JSON yang siap dikonsumsi UI.
 */

import type { IDashboardRepository, DashboardScope } from '@/core/repositories/IDashboardRepository';
import { ok, err } from '@/shared-kernel/result';
import { unexpectedDomainError } from '@/core/errors/domain-error';
import {
  summarizeActivityStatusCounts,
  summarizeActivityStatusCountsByRkAnggota,
  sumActivitySummaries,
} from '@/core/services/activity-aggregation';
import { hasKepalaRights } from '@/shared/constants/role.constants';

export class GetDashboardMetricsUseCase {
  constructor(private repo: IDashboardRepository) {}

  /** Eksekusi agregasi metrik dashboard berdasarkan scope otorisasi pengguna. */
  async execute(scope: DashboardScope) {
    try {
      const { role, pegawaiId, unitKerjaId } = scope;

      // Query yang hanya bergantung pada scope dijalankan paralel; sebelumnya
      // sekitar 10 await berurutan sehingga latensi DB terakumulasi.
      const [projectsRaw, ikus, teamsRaw, recentTasksRaw, pegawaisRaw, hr, unit] = await Promise.all([
        this.repo.findScopedProjects(scope),
        this.repo.findScopedIkus(scope),
        this.repo.findScopedTeams(scope),
        this.repo.findRecentActivities(scope),
        this.repo.findActivePegawaiWithMembership(),
        this.repo.getHrCounts(),
        unitKerjaId ? this.repo.getUnitRawMetrics(unitKerjaId) : Promise.resolve(null),
      ]);

      // 1. Projects & calculate progress

      const projectRkAnggotaIdsByProjectId = new Map(
        projectsRaw.map((project) => [
          project.id,
          project.rkAnggota.map((rkAnggota) => rkAnggota.id),
        ]),
      );
      const projectRkAnggotaIds = Array.from(
        new Set(projectsRaw.flatMap((project) => project.rkAnggota.map((rkAnggota) => rkAnggota.id))),
      );
      const leaderboardRkAnggotaIds = Array.from(
        new Set(
          pegawaisRaw.flatMap((pegawai) =>
            pegawai.anggotaRKAnggota.map((anggota) => anggota.rkAnggotaId),
          ),
        ),
      );
      // Dua agregasi status aktivitas (proyek & peringkat) juga independen.
      const [projectActivityRows, leaderboardActivityRows] = await Promise.all([
        projectRkAnggotaIds.length > 0
          ? this.repo.groupActivityStatusByRkAnggota(projectRkAnggotaIds)
          : Promise.resolve([]),
        leaderboardRkAnggotaIds.length > 0
          ? this.repo.groupActivityStatusByRkAnggota(leaderboardRkAnggotaIds)
          : Promise.resolve([]),
      ]);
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
          team: p.rkKetua?.tim?.name || 'Tanpa Tim',
          pic:
            (p.pics?.find((x) => x.isPrimary) ?? p.pics?.[0])?.pegawai?.namaLengkap ||
            'Tanpa PIC',
          status: p.status,
          progress,
          deadline: p.endDate ? new Date(p.endDate).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }) : '-',
          activitiesCount: totalTasks,
          doneActivitiesCount: doneTasks,
          ikuId: p.rkKetua?.ikuId
        };
      });

      // 2. Fetch all Activities for overall stats
      const totalProyekCount = processedProjects.length;
      const proyekBerjalanCount = processedProjects.filter((p) => p.status === 'BERJALAN').length;

      let totalTasksCount = 0;
      let doneTasksCount = 0;

      processedProjects.forEach((p) => {
        totalTasksCount += p.activitiesCount;
        doneTasksCount += p.doneActivitiesCount;
      });

      const taskPercentage = totalTasksCount > 0 ? Math.round((doneTasksCount / totalTasksCount) * 100) : 0;
      const proyekPercentage = totalProyekCount > 0 ? Math.round((processedProjects.filter(p => p.status === 'SELESAI').length / totalProyekCount) * 100) : 0;

      // 3. IKUs & Capaian per IKI JPT

      const ikiJptProgress = ikus.map((iku) => {
        // Proyek tanpa aktivitas belum punya dasar untuk menghitung persentase.
        const ikuProjects = processedProjects.filter((p) => p.ikuId === iku.id && p.activitiesCount > 0);
        const totalProj = ikuProjects.length;
        const sumProgress = ikuProjects.reduce((acc, p) => acc + p.progress, 0);
        const progress = totalProj > 0 ? Math.round(sumProgress / totalProj) : 0;

        return {
          id: iku.id,
          code: iku.code,
          name: iku.name,
          rkKetua: iku.rkKetua.length,
          target: Number(iku.target),
          progress,
          hasData: totalProj > 0,
        };
      });

      const measuredIkus = ikiJptProgress.filter((iku) => iku.hasData);
      const avgIkuProgress = measuredIkus.length > 0
        ? Math.round(measuredIkus.reduce((acc, curr) => acc + curr.progress, 0) / measuredIkus.length)
        : 0;

      // 4. Teams

      // Kepala melihat semua tim; pegawai lain hanya tim tempat ia masih menjadi anggota.
      const visibleTeams = hasKepalaRights(role)
        ? teamsRaw
        : teamsRaw.filter((t) => t.anggota.some((a) => a.pegawaiId === pegawaiId));
      const processedTeams = visibleTeams.slice(0, 3).map((t) => {
        const initials = t.name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .substring(0, 2);

        const userMembership = t.anggota.find((a) => a.pegawaiId === pegawaiId);
        const userRole = userMembership ? (userMembership.isKetua ? 'Ketua' : 'Anggota') : '';

        const avatars = t.anggota.slice(0, 2).map((a) => a.pegawai.namaLengkap);
        const extra = Math.max(0, t.anggota.length - 2);

        const colorMap: Record<string, string> = {
          '0': 'bg-navy-800',
          '1': 'bg-amber-600',
          '2': 'bg-navy-600',
        };

        // Pseudo random bg-colors based on team ID length
        const bgColor = colorMap[String(t.name.length % 3)] || 'bg-navy-800';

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

      // 5. Recent Activities (Tasks)

      const recentTasks = recentTasksRaw.map((a) => {
        let info = 'Belum ada tenggat';
        if (a.completedAt) {
          info = `Selesai ${new Date(a.completedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`;
        } else if (a.dueDate) {
          info = `Deadline ${new Date(a.dueDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`;
        }

        return {
          id: a.id,
          name: a.name,
          status: a.status,
          info
        };
      });

      // 6. Leaderboard (Peringkat Pegawai)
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
        const teamName = p.anggotaTim?.[0]?.tim?.name || 'Tanpa Tim';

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
        .filter((p) => p.totalCount > 0)
        .sort((a, b) => b.achievement - a.achievement || b.completedCount - a.completedCount)
        .slice(0, 5)
        .map((p, idx) => ({
          rank: idx + 1,
          name: p.name,
          team: p.team,
          rkCount: p.rkCount,
          taskCompletion: p.taskCompletion,
          achievement: p.achievement,
          status: p.status
        }));

      const overviewScores = [
        { label: 'IKI JPT Capaian', value: avgIkuProgress, hasData: measuredIkus.length > 0, color: 'stroke-navy-700' },
        { label: 'Proyek', value: proyekPercentage, hasData: totalProyekCount > 0, color: 'stroke-emerald-500' },
        { label: 'Task', value: taskPercentage, hasData: totalTasksCount > 0, color: 'stroke-sky-500' }
      ];

      // 9. HR metrics
      const totalPegawaiCount = hr.totalPegawai;
      const activePegawaiCount = hr.activePegawai;
      const totalTimCount = hr.totalTim;
      const involvedPegawaiCount = hr.involvedPegawai;

      // 10. Unit Kerja specific metrics (untuk pimpinan unit)
      const unitPegawaiCount = unit?.unitPegawaiCount ?? 0;
      const unitProyekCount = unit?.unitProyekCount ?? 0;
      const unitProyekBerjalan = unit?.unitProyekBerjalan ?? 0;
      const unitActivitySummary = summarizeActivityStatusCounts(unit?.unitActivityRows ?? []);
      const unitTaskTotal = unitActivitySummary.total;
      const unitTaskSelesai = unitActivitySummary.done;
      const unitTaskPercentage = unitTaskTotal > 0 ? Math.round((unitTaskSelesai / unitTaskTotal) * 100) : 0;

      // 11. Ketua Tim specific metrics
      const ketuaTims = teamsRaw.filter((t) =>
        t.anggota.some((a) => a.pegawaiId === pegawaiId && a.isKetua)
      );
      const ketuaTimIds = ketuaTims.map((t) => t.id);
      const ketuaAnggotaCount = new Set(ketuaTims.flatMap(t => t.anggota.map(a => a.pegawaiId))).size;

      const ketuaProjects = processedProjects.filter((p) => {
        const projRaw = projectsRaw.find((pr) => pr.id === p.id);
        return projRaw?.rkKetua?.timId && ketuaTimIds.includes(projRaw.rkKetua.timId);
      });

      const ketuaProyekCount = ketuaProjects.length;
      const ketuaProyekBerjalan = ketuaProjects.filter((p) => p.status === 'BERJALAN').length;

      let ketuaTaskTotal = 0;
      let ketuaTaskSelesai = 0;
      ketuaProjects.forEach((p) => {
        ketuaTaskTotal += p.activitiesCount;
        ketuaTaskSelesai += p.doneActivitiesCount;
      });
      const ketuaTaskPercentage = ketuaTaskTotal > 0 ? Math.round((ketuaTaskSelesai / ketuaTaskTotal) * 100) : 0;

      const ketuaRkAnggotaCount = ketuaProjects.length > 0
        ? await this.repo.countRkAnggotaForProjects(ketuaProjects.map((p) => p.id))
        : 0;

      return ok({
        stats: {
          teamCount: visibleTeams.length,
          ikuWithData: measuredIkus.length,
          hasKetuaTasks: ketuaTaskTotal > 0,
          hasUnitTasks: unitTaskTotal > 0,
          totalIku: ikus.length,
          avgIkuProgress: `${avgIkuProgress}%`,
          totalProyek: totalProyekCount,
          proyekBerjalan: `${proyekBerjalanCount} berjalan`,
          totalTask: `${doneTasksCount} / ${totalTasksCount}`,
          taskPercentage: `${taskPercentage}%`,
          personalRkCount: me?.rkCount ?? 0,
          personalTaskCount: me?.completedCount ?? 0,
          personalTaskTotal: me?.totalCount ?? 0,
          personalTaskPercentage: me ? `${me.achievement}%` : '0%',
          totalPegawai: totalPegawaiCount,
          activePegawai: activePegawaiCount,
          activePegawaiPercentage: totalPegawaiCount > 0 ? `${Math.round((activePegawaiCount / totalPegawaiCount) * 100)}% aktif` : '0% aktif',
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
        teams: processedTeams,
        recentTasks,
        projects: processedProjects.slice(0, 4),
        ikuAchievements: ikiJptProgress.map(i => ({ code: `IKI JPT-${i.code}`, name: i.name, percentage: i.progress, hasData: i.hasData })),
        heatmapData: [],
        leaderboard: sortedLeaderboard
      });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed to generate dashboard metrics'));
    }
  }
}
