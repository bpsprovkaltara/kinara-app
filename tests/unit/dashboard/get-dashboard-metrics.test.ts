/**
 * Unit test: GetDashboardMetricsUseCase
 *
 * Fokus pengujian (lihat spesifikasi task):
 *   1. Happy path dengan fixture kecil — verifikasi kalkulasi nyata:
 *      taskPercentage, progress proyek, totalProyek, proyekBerjalan
 *   2. Data kosong atau nol tampil apa adanya, tanpa angka pengganti
 *   3. Scope role — findScopedProjects dipanggil dengan scope yang sama
 *   4. getUnitRawMetrics TIDAK dipanggil saat unitKerjaId null;
 *      dipanggil saat unitKerjaId truthy
 *
 * Catatan:
 * - Helper agregasi (@/core/services/activity-aggregation) dipakai NYATA,
 *   tidak di-mock, agar kalkulasi divalidasi end-to-end.
 * - Semua method repo di-mock dengan vi.fn() seminimal mungkin.
 */

import { describe, expect, it, vi } from 'bun:test';
import { GetDashboardMetricsUseCase } from '@/core/use-cases/dashboard/GetDashboardMetrics';
import type {
  IDashboardRepository,
  DashboardScope,
  DashboardProjectRow,
  DashboardActivityGroupRow,
  DashboardIkuRow,
  DashboardTeamRow,
  DashboardRecentActivityRow,
  DashboardPegawaiRow,
} from '@/core/repositories/IDashboardRepository';
import { assertErr } from '../../utils/result-assertions';

// ─── Scope fixture ────────────────────────────────────────────────────────────

const SCOPE_KEPALA: DashboardScope = { role: 'KEPALA', pegawaiId: 'pegawai-1', unitKerjaId: null };
const SCOPE_PEGAWAI: DashboardScope = { role: 'PEGAWAI', pegawaiId: 'pegawai-2', unitKerjaId: null };

// ─── Factory helpers fixture repo ─────────────────────────────────────────────

/** Proyek 'BERJALAN' dengan 2 RKAnggota (rka-1, rka-2). */
function makeProjectRow(status = 'BERJALAN'): DashboardProjectRow {
  return {
    id: 'proyek-1',
    name: 'Proyek Alpha',
    code: 'PRY-001',
    status,
    endDate: new Date('2026-12-31'),
    pics: [{ isPrimary: true, pegawai: { namaLengkap: 'Budi Santoso' } }],
    rkKetua: { ikuId: 'iku-1', timId: 'tim-1', tim: { name: 'Tim Alpha' } },
    rkAnggota: [{ id: 'rka-1' }, { id: 'rka-2' }],
  };
}

/** GroupBy rows: rka-1 punya 3 aktivitas (2 DONE, 1 TODO); rka-2 punya 2 (1 DONE, 1 TODO). */
function makeActivityGroupRows(): DashboardActivityGroupRow[] {
  return [
    { rkAnggotaId: 'rka-1', status: 'DONE', _count: { _all: 2 } },
    { rkAnggotaId: 'rka-1', status: 'TODO', _count: { _all: 1 } },
    { rkAnggotaId: 'rka-2', status: 'DONE', _count: { _all: 1 } },
    { rkAnggotaId: 'rka-2', status: 'TODO', _count: { _all: 1 } },
  ];
}

/** IKU dengan 1 rkKetua entry. */
function makeIkuRow(): DashboardIkuRow {
  return {
    id: 'iku-1',
    code: 'IKU-001',
    name: 'IKU Pertama',
    target: 100,
    rkKetua: [{ id: 'rkk-1' }],
  };
}

function makeTeamRow(pegawaiId = 'pegawai-1'): DashboardTeamRow {
  return {
    id: 'tim-1',
    name: 'Tim Alpha',
    anggota: [
      { pegawaiId, isKetua: true, pegawai: { namaLengkap: 'Budi' } },
      { pegawaiId: 'pegawai-lain', isKetua: false, pegawai: { namaLengkap: 'Siti' } },
    ],
  };
}

function makeRecentActivity(): DashboardRecentActivityRow {
  return {
    id: 'akt-1',
    name: 'Aktivitas Terbaru',
    status: 'TODO',
    completedAt: null,
    dueDate: new Date('2026-07-01'),
  };
}

function makePegawaiRow(id = 'pegawai-1'): DashboardPegawaiRow {
  return {
    id,
    namaLengkap: 'Budi Santoso',
    status: 'AKTIF',
    anggotaRKAnggota: [{ rkAnggotaId: 'rka-1' }],
    anggotaTim: [{ tim: { name: 'Tim Alpha' } }],
  };
}

/** Buat mock repo lengkap dengan override opsional per method. */
function makeRepo(overrides: Partial<{
  projects: DashboardProjectRow[];
  activityRows: DashboardActivityGroupRow[];
  ikus: DashboardIkuRow[];
  teams: DashboardTeamRow[];
  recentActivities: DashboardRecentActivityRow[];
  pegawaiRows: DashboardPegawaiRow[];
  hrCounts: { totalPegawai: number; activePegawai: number; totalTim: number; involvedPegawai: number };
  unitMetrics: { unitPegawaiCount: number; unitProyekCount: number; unitProyekBerjalan: number; unitActivityRows: [] };
  rkAnggotaCount: number;
}> = {}): IDashboardRepository {
  const {
    projects = [],
    activityRows = [],
    ikus = [],
    teams = [],
    recentActivities = [],
    pegawaiRows = [],
    hrCounts = { totalPegawai: 0, activePegawai: 0, totalTim: 0, involvedPegawai: 0 },
    unitMetrics = { unitPegawaiCount: 0, unitProyekCount: 0, unitProyekBerjalan: 0, unitActivityRows: [] },
    rkAnggotaCount = 0,
  } = overrides;

  return {
    findScopedProjects: vi.fn(async () => projects),
    groupActivityStatusByRkAnggota: vi.fn(async () => activityRows),
    findScopedIkus: vi.fn(async () => ikus),
    findScopedTeams: vi.fn(async () => teams),
    findRecentActivities: vi.fn(async () => recentActivities),
    findActivePegawaiWithMembership: vi.fn(async () => pegawaiRows),
    getHrCounts: vi.fn(async () => hrCounts),
    getUnitRawMetrics: vi.fn(async () => unitMetrics),
    countRkAnggotaForProjects: vi.fn(async () => rkAnggotaCount),
  } as unknown as IDashboardRepository;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('GetDashboardMetricsUseCase', () => {

  // ─── 1. Happy path dengan kalkulasi nyata ──────────────────────────────────

  describe('happy path dengan fixture kecil', () => {
    it('menghitung taskPercentage dan progress proyek secara akurat', async () => {
      // Fixture: 1 proyek BERJALAN dengan total 5 aktivitas, 3 di antaranya DONE
      // rka-1: 2 DONE + 1 TODO = 3 total, 2 done
      // rka-2: 1 DONE + 1 TODO = 2 total, 1 done
      // Gabungan: total=5, done=3 → progress=60%, taskPercentage=60%
      const repo = makeRepo({
        projects: [makeProjectRow('BERJALAN')],
        activityRows: makeActivityGroupRows(),
        ikus: [makeIkuRow()],
        teams: [makeTeamRow('pegawai-1')],
        recentActivities: [makeRecentActivity()],
        pegawaiRows: [makePegawaiRow('pegawai-1')],
        hrCounts: { totalPegawai: 5, activePegawai: 4, totalTim: 2, involvedPegawai: 3 },
      });

      const result = await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const { stats, projects } = result.value;

      // totalProyek = 1 (satu proyek di fixture)
      expect(stats.totalProyek).toBe(1);

      // proyekBerjalan = "1 berjalan" (status = BERJALAN)
      expect(stats.proyekBerjalan).toBe('1 berjalan');

      // taskPercentage = 3/5 = 60%
      expect(stats.taskPercentage).toBe('60%');

      // totalTask = "3 / 5"
      expect(stats.totalTask).toBe('3 / 5');

      // progress proyek di output projects[0] harus 60
      expect(projects[0].progress).toBe(60);
      expect(projects[0].name).toBe('Proyek Alpha');
    });

    it('proyek SELESAI dihitung dalam proyekPercentage dengan benar', async () => {
      // 1 dari 2 proyek SELESAI → proyekPercentage = 50%
      const proj1: DashboardProjectRow = { ...makeProjectRow('SELESAI'), id: 'p-1', rkAnggota: [] };
      const proj2: DashboardProjectRow = { ...makeProjectRow('BERJALAN'), id: 'p-2', rkAnggota: [] };

      const repo = makeRepo({
        projects: [proj1, proj2],
        activityRows: [],
        ikus: [],
        teams: [],
        recentActivities: [],
        pegawaiRows: [],
        hrCounts: { totalPegawai: 0, activePegawai: 0, totalTim: 0, involvedPegawai: 0 },
      });

      const result = await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // proyekPercentage = round(1/2 * 100) = 50
      const proyekScore = result.value.overviewScores.find(s => s.label === 'Proyek');
      expect(proyekScore?.value).toBe(50);
    });
  });

  // ─── 2. Data kosong atau nol tidak diganti angka lain ─────────────────────

  describe('data kosong atau nol', () => {
    it('semua skor 0 saat belum ada indikator, proyek, dan task', async () => {
      const result = await new GetDashboardMetricsUseCase(makeRepo()).execute(SCOPE_KEPALA);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.overviewScores.map(({ label, value }) => [label, value])).toEqual([
        ['IKI JPT Capaian', 0],
        ['Proyek', 0],
        ['Task', 0],
      ]);
      expect(result.value.stats.avgIkuProgress).toBe('0%');
    });

    it('indikator tanpa progres tetap 0 dan ikut menurunkan rata-rata', async () => {
      // iku-1 punya proyek dengan progres 60%; iku-2 belum punya proyek.
      const repo = makeRepo({
        projects: [makeProjectRow()],
        activityRows: makeActivityGroupRows(),
        ikus: [makeIkuRow(), { ...makeIkuRow(), id: 'iku-2', code: 'IKU-002' }],
      });

      const result = await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.ikiJptProgress.map((iku) => iku.progress)).toEqual([60, 0]);
      expect(result.value.ikuAchievements.map((iku) => iku.percentage)).toEqual([60, 0]);
      expect(result.value.stats.avgIkuProgress).toBe('30%');
    });

    it('peringkat memakai capaian asli dan hanya memuat pegawai yang punya task', async () => {
      const repo = makeRepo({
        activityRows: [
          { rkAnggotaId: 'rka-1', status: 'TODO', _count: { _all: 4 } },
          { rkAnggotaId: 'rka-2', status: 'DONE', _count: { _all: 1 } },
          { rkAnggotaId: 'rka-2', status: 'TODO', _count: { _all: 1 } },
        ],
        pegawaiRows: [
          { ...makePegawaiRow('belum-selesai'), anggotaRKAnggota: [{ rkAnggotaId: 'rka-1' }] },
          { ...makePegawaiRow('tanpa-task'), anggotaRKAnggota: [] },
          { ...makePegawaiRow('separuh'), anggotaRKAnggota: [{ rkAnggotaId: 'rka-2' }] },
        ],
      });

      const result = await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.leaderboard.map((p) => [p.rank, p.taskCompletion, p.achievement])).toEqual([
        [1, '1/2', 50],
        [2, '0/4', 0],
      ]);
    });

    it('taskPercentage = 0% saat tidak ada aktivitas', async () => {
      const repo = makeRepo();

      const result = await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.stats.taskPercentage).toBe('0%');
    });
  });

  // ─── 3. Scope role diteruskan ke repo ──────────────────────────────────────

  describe('scope role diteruskan ke repo', () => {
    it('findScopedProjects dipanggil dengan scope yang sama dengan input', async () => {
      const repo = makeRepo();
      const scope: DashboardScope = { role: 'UMUM', pegawaiId: 'pg-5', unitKerjaId: 'uk-3' };

      await new GetDashboardMetricsUseCase(repo).execute(scope);

      expect(repo.findScopedProjects).toHaveBeenCalledWith(scope);
    });

    it('findScopedIkus dipanggil dengan scope yang sama', async () => {
      const repo = makeRepo();

      await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);

      expect(repo.findScopedIkus).toHaveBeenCalledWith(SCOPE_KEPALA);
    });

    it('findScopedTeams dipanggil dengan scope yang sama', async () => {
      const repo = makeRepo();

      await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);

      expect(repo.findScopedTeams).toHaveBeenCalledWith(SCOPE_KEPALA);
    });
  });

  // ─── 4. getUnitRawMetrics hanya dipanggil bila unitKerjaId truthy ──────────

  describe('getUnitRawMetrics conditional call', () => {
    it('getUnitRawMetrics TIDAK dipanggil saat unitKerjaId = null', async () => {
      const repo = makeRepo();
      const scope: DashboardScope = { role: 'PEGAWAI', pegawaiId: 'pg-1', unitKerjaId: null };

      await new GetDashboardMetricsUseCase(repo).execute(scope);

      expect(repo.getUnitRawMetrics).not.toHaveBeenCalled();
    });

    it('getUnitRawMetrics dipanggil saat unitKerjaId truthy', async () => {
      const repo = makeRepo({
        unitMetrics: { unitPegawaiCount: 5, unitProyekCount: 2, unitProyekBerjalan: 1, unitActivityRows: [] },
      });
      const scope: DashboardScope = { role: 'UMUM', pegawaiId: 'pg-1', unitKerjaId: 'uk-99' };

      await new GetDashboardMetricsUseCase(repo).execute(scope);

      expect(repo.getUnitRawMetrics).toHaveBeenCalledWith('uk-99');
    });

    it('saat unitKerjaId truthy, stats.unitPegawai mencerminkan nilai dari getUnitRawMetrics', async () => {
      const repo = makeRepo({
        unitMetrics: { unitPegawaiCount: 8, unitProyekCount: 3, unitProyekBerjalan: 2, unitActivityRows: [] },
      });
      const scope: DashboardScope = { role: 'UMUM', pegawaiId: 'pg-1', unitKerjaId: 'uk-99' };

      const result = await new GetDashboardMetricsUseCase(repo).execute(scope);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.stats.unitPegawai).toBe(8);
      expect(result.value.stats.unitProyek).toBe(3);
      expect(result.value.stats.unitProyekBerjalan).toBe('2 berjalan');
    });
  });

  // ─── 5. repo throw → APPLICATION_ERROR ────────────────────────────────────

  it('repo throw → APPLICATION_ERROR', async () => {
    const repo = {
      findScopedProjects: vi.fn(async () => { throw new Error('DB unreachable'); }),
      groupActivityStatusByRkAnggota: vi.fn(),
      findScopedIkus: vi.fn(),
      findScopedTeams: vi.fn(),
      findRecentActivities: vi.fn(),
      findActivePegawaiWithMembership: vi.fn(),
      getHrCounts: vi.fn(),
      getUnitRawMetrics: vi.fn(),
      countRkAnggotaForProjects: vi.fn(),
    } as unknown as IDashboardRepository;

    const result = await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });

  // ─── 6. Verifikasi struktur output ────────────────────────────────────────

  it('output memiliki semua kunci level atas yang dibutuhkan UI', async () => {
    const repo = makeRepo();
    const result = await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const keys = Object.keys(result.value);
    expect(keys).toContain('stats');
    expect(keys).toContain('overviewScores');
    expect(keys).toContain('ikiJptProgress');
    expect(keys).toContain('teams');
    expect(keys).toContain('recentTasks');
    expect(keys).toContain('projects');
    expect(keys).toContain('leaderboard');
    expect(keys).toContain('ikuAchievements');
  });

  it('HR stats muncul di output.stats berdasarkan getHrCounts', async () => {
    const repo = makeRepo({
      hrCounts: { totalPegawai: 20, activePegawai: 18, totalTim: 4, involvedPegawai: 15 },
    });

    const result = await new GetDashboardMetricsUseCase(repo).execute(SCOPE_KEPALA);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.stats.totalPegawai).toBe(20);
    expect(result.value.stats.activePegawai).toBe(18);
    expect(result.value.stats.totalTim).toBe(4);
    expect(result.value.stats.involvedPegawai).toBe(15);
    // Persentase aktif = 18/20 * 100 = 90%
    expect(result.value.stats.activePegawaiPercentage).toBe('90% aktif');
  });
});
