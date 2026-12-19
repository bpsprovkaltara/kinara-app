import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { DashboardMetrics } from '@/presentation/hooks/use-dashboard';

const metrics = {
  leaderboard: [
    { rank: 2, name: 'Pegawai Kedua', team: 'Tim Survei', rkCount: 3, taskCompletion: '10/12', achievement: 75, status: 'AKTIF' },
    { rank: 3, name: 'Pegawai Ketiga', team: 'Tim Survei', rkCount: 1, taskCompletion: '-', achievement: 52, status: 'AKTIF' },
    { rank: 1, name: 'Pegawai Pertama', team: 'Tim Survei', rkCount: 4, taskCompletion: '9/10', achievement: 95, status: 'AKTIF' },
  ],
  heatmapData: [{ iku: 'IKI-01', kuantitas: 80, kualitas: 60, waktu: 40, biaya: 20 }],
  ikuAchievements: [
    { code: 'IKI-01', name: 'Cakupan Pendataan', percentage: 80 },
    { code: 'IKI-02', name: 'Ketepatan Waktu', percentage: 60 },
    { code: '', name: 'Pengendalian Biaya', percentage: 20 },
  ],
  projects: [
    {
      id: 'proyek-uji', code: 'PRY-01', name: 'Survei Harga', team: 'Tim Survei',
      pic: 'Pegawai Pertama', status: 'BERJALAN', progress: 65, deadline: '31 Des 2026',
    },
  ],
} satisfies Pick<DashboardMetrics, 'leaderboard' | 'heatmapData' | 'ikuAchievements' | 'projects'>;

mock.module('@/presentation/hooks/use-dashboard', () => ({
  useDashboardMetrics: () => ({ data: { data: metrics }, isLoading: false }),
}));
const {
  LeaderboardSection, TargetAspekHeatmapSection, CapaianIkiBarSection, ProyekAktifSection,
} = await import('@/presentation/components/dashboard/dashboard-sections');

describe('bagian dasbor dengan data', () => {
  it('mengurutkan peringkat berdasarkan capaian lalu jumlah task selesai', () => {
    render(<LeaderboardSection />);
    const table = within(screen.getByRole('region', { name: 'Tabel peringkat pegawai' }));
    const employeeOrder = () => table.getAllByRole('row').slice(1).map(
      (row) => within(row).getByText(/^Pegawai /).textContent,
    );

    expect(employeeOrder()).toEqual(['Pegawai Pertama', 'Pegawai Kedua', 'Pegawai Ketiga']);
    fireEvent.pointerDown(screen.getByRole('combobox', { name: 'Urutkan peringkat pegawai' }), {
      button: 0, ctrlKey: false, pointerType: 'mouse',
    });
    fireEvent.click(screen.getByRole('option', { name: 'Task Terbanyak' }));
    expect(employeeOrder()).toEqual(['Pegawai Kedua', 'Pegawai Pertama', 'Pegawai Ketiga']);
  });

  it('mencocokkan persentase heatmap dengan kolom aspek dan menampilkan legenda', () => {
    render(<TargetAspekHeatmapSection />);
    const table = within(screen.getByRole('region', { name: 'Heatmap target aspek per IKI JPT' }));
    expect(table.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'IKI JPT', 'Kuantitas', 'Kualitas', 'Waktu', 'Biaya',
    ]);
    const row = table.getByRole('row', { name: /IKI-01/ });
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      'IKI-01', '80%', '60%', '40%', '20%',
    ]);
    expect(screen.getByText('≥80%')).toBeTruthy();
    expect(screen.getByText('<40%')).toBeTruthy();
  });

  it('menampilkan kode IKI bila tersedia beserta persentase capaiannya', () => {
    render(<CapaianIkiBarSection />);

    expect(screen.getByText('IKI-01 - Cakupan Pendataan')).toBeTruthy();
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText('Pengendalian Biaya')).toBeTruthy();
    expect(screen.getByText('20%')).toBeTruthy();
  });

  it('menampilkan proyek aktif, progres, dan tautan pengelolaan', () => {
    render(<ProyekAktifSection showAddButton />);

    const row = within(screen.getByRole('row', { name: /Survei Harga/ }));
    expect(row.getByText('PRY-01 · Tim Survei')).toBeTruthy();
    expect(row.getByText('Pegawai Pertama')).toBeTruthy();
    expect(row.getByText('Berjalan')).toBeTruthy();
    expect(row.getByText('65%')).toBeTruthy();
    expect(row.getByText('31 Des 2026')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Tambah Proyek' }).getAttribute('href')).toBe('/proyek');
  });
});
