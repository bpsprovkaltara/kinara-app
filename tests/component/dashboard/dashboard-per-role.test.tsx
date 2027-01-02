import { describe, expect, it, mock } from 'bun:test';
import { render, screen } from '@testing-library/react';

// Hook data dan sesi dipalsukan: yang diuji adalah komposisi bagian dasbor per role,
// bukan pengambilan data (ditutup tes hook/API).
const stats = {
  teamCount: 4, ikuWithData: 7, totalIku: 8, avgIkuProgress: '61%', totalProyek: 12, proyekBerjalan: '5 berjalan', totalTask: '30 / 50', taskPercentage: '60%',
  personalRkCount: 2, personalTaskCount: 3, personalTaskTotal: 9, personalTaskPercentage: '33%',
  totalPegawai: 80, activePegawai: 75, activePegawaiPercentage: '94%', totalTim: 6, involvedPegawai: 70,
  unitPegawai: 20, unitProyek: 4, unitProyekBerjalan: '2 berjalan', unitTask: '8 / 12', unitTaskPercentage: '66%',
  ketuaAnggota: 5, ketuaRkAnggota: 4, ketuaProyek: 3, ketuaProyekBerjalan: '1 berjalan', ketuaTask: '2 / 4', ketuaTaskPercentage: '50%',
};
const metrics = { data: { stats, overviewScores: [
  { label: 'IKI JPT Capaian', value: 61, color: '', hasData: true }, { label: 'Proyek', value: 25, color: '', hasData: true }, { label: 'Task', value: 60, color: '', hasData: true },
], ikiJptProgress: [], teams: [], tasks: [], leaderboard: [], proyek: [], heatmap: [] } };
mock.module('@/presentation/hooks/use-dashboard', () => ({ useDashboardMetrics: () => ({ data: metrics, isLoading: false }) }));
let role = 'KEPALA';
mock.module('next-auth/react', () => ({ useSession: () => ({ data: { user: { pegawai: { role } } } }) }));

const { KepalaDashboard } = await import('@/presentation/components/dashboard/KepalaDashboard');
const { AnggotaDashboard } = await import('@/presentation/components/dashboard/AnggotaDashboard');
const { KetuaTimDashboard } = await import('@/presentation/components/dashboard/KetuaTimDashboard');
const { AuditorDashboard } = await import('@/presentation/components/dashboard/AuditorDashboard');
const { UmumDashboard } = await import('@/presentation/components/dashboard/UmumDashboard');

const session = { user: { pegawai: { role } }, expires: '' } as never;
const has = (text: string) => screen.queryAllByText(text).length > 0;

describe('komposisi dasbor per role', () => {
  it('KEPALA melihat ringkasan organisasi, capaian IKI, leaderboard, dan proyek aktif', () => {
    render(<KepalaDashboard session={session} />);
    expect(has('Ringkasan Capaian')).toBe(true);
    expect(has('Target Aspek per IKI JPT')).toBe(false);
    expect(has('Belum ada aktivitas yang tercatat di Kinara.')).toBe(true);
    expect(screen.queryByRole('combobox', { name: 'Filter tim' })).toBeNull();
    expect(has('Capaian IKI JPT')).toBe(true);
    expect(has('Proyek Aktif')).toBe(true);
    // Jumlah di balik persentase ikut di Ringkasan Capaian, bukan di kartu terpisah.
    expect(screen.getByText('7 indikator')).toBeTruthy();
    expect(screen.getByText('12 proyek, 5 berjalan')).toBeTruthy();
    expect(screen.getByText('30 / 50 selesai')).toBeTruthy();
    expect(screen.getAllByText('61%')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Export' })).toBeTruthy();
  });

  it('Anggota hanya melihat Tim Saya dan Task Terbaru, tanpa capaian IKI organisasi', () => {
    role = 'PEGAWAI';
    render(<AnggotaDashboard session={session} />);
    expect(has('Tim Saya')).toBe(true);
    expect(has('4 tim')).toBe(true);
    expect(has('Task Terbaru')).toBe(true);
    expect(screen.getByText('Task Selesai').nextElementSibling?.textContent).toBe('3 / 9(33%)');
    expect(has('Capaian IKI JPT')).toBe(false);
    expect(has('Proyek Aktif')).toBe(false);
    expect(has('Ringkasan Capaian')).toBe(false);
  });

  it('Ketua Tim melihat capaian IKI, proyek aktif, tim, dan task, tanpa ringkasan organisasi', () => {
    role = 'PEGAWAI';
    render(<KetuaTimDashboard session={session} />);
    expect(has('Capaian IKI JPT')).toBe(true);
    expect(has('Proyek Aktif')).toBe(true);
    expect(has('Tim Saya')).toBe(true);
    expect(has('4 tim')).toBe(true);
    expect(has('Task Terbaru')).toBe(true);
    expect(has('Ringkasan Capaian')).toBe(false);
  });

  it('Auditor membaca capaian dan proyek tetapi tidak punya Tim Saya atau Task Terbaru', () => {
    role = 'AUDITOR';
    render(<AuditorDashboard session={session} />);
    expect(has('Ringkasan Capaian')).toBe(true);
    expect(has('Target Aspek per IKI JPT')).toBe(false);
    expect(has('Belum ada aktivitas yang tercatat di Kinara.')).toBe(true);
    expect(screen.queryByRole('combobox', { name: 'Filter tim' })).toBeNull();
    expect(has('Proyek Aktif')).toBe(true);
    expect(has('Tim Saya')).toBe(false);
    expect(has('Task Terbaru')).toBe(false);
  });

  it('Bagian Umum melihat Tim Saya tetapi tidak Proyek Aktif atau Task Terbaru', () => {
    role = 'UMUM';
    render(<UmumDashboard session={session} />);
    expect(has('Tim Saya')).toBe(true);
    expect(has('4 tim')).toBe(true);
    expect(has('Proyek Aktif')).toBe(false);
    expect(has('Task Terbaru')).toBe(false);
  });
});
