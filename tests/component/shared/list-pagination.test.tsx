import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen } from '@testing-library/react';
import { ListPagination } from '@/presentation/components/shared/list-pagination';

const base = { currentCount: 20, itemLabel: 'pegawai', total: 95, onPageChange: () => {} };

describe('ListPagination', () => {
  it('menampilkan ringkasan dan menyembunyikan tombol bila hanya satu halaman', () => {
    render(<ListPagination {...base} page={1} totalPages={1} />);
    expect(screen.getByText(/Menampilkan 20 dari 95 pegawai/)).toBeTruthy();
    expect(screen.queryByText('Sebelumnya')).toBeNull();
  });

  it('menonaktifkan Sebelumnya di halaman pertama dan Selanjutnya di halaman terakhir', () => {
    const { rerender } = render(<ListPagination {...base} page={1} totalPages={5} />);
    expect((screen.getByText('Sebelumnya') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByText('Selanjutnya') as HTMLButtonElement).disabled).toBe(false);
    rerender(<ListPagination {...base} page={5} totalPages={5} />);
    expect((screen.getByText('Selanjutnya') as HTMLButtonElement).disabled).toBe(true);
  });

  it('memanggil onPageChange dengan halaman tujuan, tidak keluar batas, dan jendela maksimal lima halaman', () => {
    const onPageChange = mock(() => {});
    render(<ListPagination {...base} page={4} totalPages={9} onPageChange={onPageChange} />);
    expect(['2', '3', '4', '5', '6'].every((label) => screen.queryByText(label))).toBe(true);
    expect(screen.queryByText('7')).toBeNull();
    fireEvent.click(screen.getByText('Sebelumnya'));
    fireEvent.click(screen.getByText('Selanjutnya'));
    fireEvent.click(screen.getByText('6'));
    expect(onPageChange.mock.calls.map((call) => call[0])).toEqual([3, 5, 6]);
  });

  it('totalPages 0 diperlakukan sebagai satu halaman', () => {
    render(<ListPagination {...base} total={0} currentCount={0} page={1} totalPages={0} />);
    expect(screen.queryByText('Selanjutnya')).toBeNull();
  });
});
