import { expect, it, mock } from 'bun:test';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getWitaWeekBounds, toIsoDate } from '@/shared/utils/siklus-dates';

mock.module('next-auth/react', () => ({
  useSession: () => ({ data: { user: { pegawai: { id: 'ketua', role: 'PEGAWAI' } } } }),
}));
mock.module('@/presentation/hooks/use-tim', () => ({
  useTimList: () => ({ data: { data: [{ id: 'tim', name: 'Survei', anggota: [
    { pegawai: { id: 'ketua' }, isKetua: true },
    { pegawai: { id: 'a', namaLengkap: 'Ani' } },
  ] }] } }),
}));
mock.module('@/presentation/hooks/use-periode', () => ({ useActivePeriode: () => ({}) }));
mock.module('@/presentation/hooks/use-siklus-penugasan', () => ({
  useSiklusPenugasanBatch: () => ({ data: { data: [
    { id: 's', timId: 'tim', startDate: toIsoDate(getWitaWeekBounds().start) },
  ] } }),
}));
mock.module('@/presentation/components/task/siklus-management-card', () => ({ SiklusManagementCard: () => null }));
mock.module('@/presentation/components/task/bagikan-tugas-sheet', () => ({ BagikanTugasSheet: () => null }));
let total = 0;
mock.module('@/presentation/hooks/use-aktivitas', () => ({
  useAktivitasList: () => ({ data: { total, data: Array.from({ length: Math.min(total, 100) }, () => ({ pegawaiId: 'a' })) } }),
}));
const { default: Page } = await import('@/app/(dashboard)/delegasi-tugas/page');

it('membedakan tugas kosong, lengkap, dan terpotong', () => {
  const client = new QueryClient();
  const page = () => <QueryClientProvider client={client}><Page /></QueryClientProvider>;
  const { rerender } = render(page());
  expect(screen.getByText('Belum ada tugas yang tercatat di Kinara minggu ini.')).toBeTruthy();
  total = 100;
  rerender(page());
  expect(screen.queryByText(/jumlah tugas belum lengkap/i)).toBeNull();
  total = 101;
  rerender(page());
  expect(screen.getByText(/jumlah tugas belum lengkap.*100 dari 101/i)).toBeTruthy();
  expect(screen.getByText(/100 tugas/)).toBeTruthy();
});
