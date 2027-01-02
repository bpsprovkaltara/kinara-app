import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { DashboardMetrics } from '@/presentation/hooks/use-dashboard';

const metrics = {
  leaderboard: [
    { rank: 2, name: 'Pegawai Kedua', team: 'Tim Survei', rkCount: 3, taskCompletion: '10/12', achievement: 75, status: 'AKTIF' },
    { rank: 3, name: 'Pegawai Ketiga', team: 'Tim Survei', rkCount: 1, taskCompletion: '-', achievement: 52, status: 'AKTIF' },
    { rank: 1, name: 'Pegawai Pertama', team: 'Tim Survei', rkCount: 4, taskCompletion: '9/10', achievement: 95, status: 'AKTIF' },
  ],
  overviewScores: [{ label: 'Proyek', value: 0, color: '', hasData: true }, { label: 'Task', value: 0, color: '', hasData: false }],
  ikuAchievements: [
    { code: 'IKI-03', name: 'Tanpa aktivitas', hasData: false, percentage: 0 },
    { code: 'IKI-01', name: 'Cakupan Pendataan', hasData: true, percentage: 80 },
    { code: 'IKI-02', name: 'Ketepatan Waktu', hasData: true, percentage: 60 },
    { code: '', name: 'Pengendalian Biaya', hasData: true, percentage: 20 },
  ],
  projects: [
    {
      id: 'kosong', code: 'PRY-02', name: 'Tanpa kegiatan', team: 'Tim Survei',
      pic: 'Pegawai Kedua', status: 'BERJALAN', activitiesCount: 0, progress: 0, deadline: '-',
    },
    {
      id: 'proyek-uji', code: 'PRY-01', name: 'Survei Harga', team: 'Tim Survei',
      pic: 'Pegawai Pertama', status: 'BERJALAN', activitiesCount: 20, progress: 65, deadline: '31 Des 2026',
    },
  ],
} satisfies Pick<DashboardMetrics, 'leaderboard' | 'overviewScores' | 'ikuAchievements' | 'projects'>;

mock.module('@/presentation/hooks/use-dashboard', () => ({
  useDashboardMetrics: () => ({ data: { data: metrics }, isLoading: false }),
}));
const {
  LeaderboardSection, RingkasanCapaianSection, CapaianIkiBarSection, ProyekAktifSection,
} = await import('@/presentation/components/dashboard/dashboard-sections');

describe('bagian dasbor dengan data', () => {
  it('mengurutkan peringkat berdasarkan capaian lalu jumlah task selesai', () => {
    render(<LeaderboardSection />);
    const table = within(screen.getByRole('region', { name: 'Tabel peringkat pegawai' }));
    expect(screen.getByText(/tercatat di Kinara.*bukan nilai kinerja/i)).toBeTruthy();
    expect(table.getByText('Aktivitas selesai / total')).toBeTruthy();
    expect(table.getByText('Persentase selesai')).toBeTruthy();
    const employeeOrder = () => table.getAllByRole('row').slice(1).map(
      (row) => within(row).getByText(/^Pegawai /).textContent,
    );

    expect(employeeOrder()).toEqual(['Pegawai Pertama', 'Pegawai Kedua', 'Pegawai Ketiga']);
    fireEvent.pointerDown(screen.getByRole('combobox', { name: 'Urutkan peringkat pegawai' }), {
      button: 0, ctrlKey: false, pointerType: 'mouse',
    });
    fireEvent.click(screen.getByRole('option', { name: 'Jumlah selesai' }));
    expect(employeeOrder()).toEqual(['Pegawai Kedua', 'Pegawai Pertama', 'Pegawai Ketiga']);
  });

  it('membedakan persentase nol dari data kosong', () => {
    render(<RingkasanCapaianSection />);
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('Belum ada data')).toBeTruthy();
  });

  it('menampilkan kode IKI bila tersedia beserta persentase capaiannya', () => {
    render(<CapaianIkiBarSection />);
    expect(screen.getByText('Belum ada data')).toBeTruthy();
    expect(screen.queryByText('0%')).toBeNull();

    expect(screen.getByText('IKI-01 - Cakupan Pendataan')).toBeTruthy();
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText('Pengendalian Biaya')).toBeTruthy();
    expect(screen.getByText('20%')).toBeTruthy();
  });

  it('menampilkan proyek aktif, progres, dan tautan pengelolaan', () => {
    render(<ProyekAktifSection showAddButton />);

    const empty = within(screen.getByRole('row', { name: /Tanpa kegiatan/ }));
    expect(empty.getByText('Belum ada data')).toBeTruthy();
    expect(empty.queryByText('0%')).toBeNull();
    const row = within(screen.getByRole('row', { name: /Survei Harga/ }));
    expect(row.getByText('PRY-01 · Tim Survei')).toBeTruthy();
    expect(row.getByText('Pegawai Pertama')).toBeTruthy();
    expect(row.getByText('Berjalan')).toBeTruthy();
    expect(row.getByText('65%')).toBeTruthy();
    expect(row.getByText('31 Des 2026')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Tambah Proyek' }).getAttribute('href')).toBe('/proyek');
  });
});
