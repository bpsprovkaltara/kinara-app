import { describe, expect, it } from 'bun:test';
import { render, screen, within } from '@testing-library/react';
import { EmptyState } from '@/presentation/components/shared/empty-state';
import { StatStrip } from '@/presentation/components/shared/stat-strip';

describe('StatStrip', () => {
  it('memasangkan label dengan nilainya dan menyebut cakupan angka hanya bila diberikan', () => {
    const items = [{ label: 'Draft', value: 4 }, { label: 'Task Selesai', value: '3 / 9', detail: '33%' }];
    const { rerender } = render(<StatStrip label="Ringkasan" items={items} note="di halaman ini" />);
    const strip = within(screen.getByRole('region', { name: 'Ringkasan' }));
    expect(strip.getByText('Draft').nextElementSibling?.textContent).toBe('4');
    expect(strip.getByText('Task Selesai').nextElementSibling?.textContent).toBe('3 / 9(33%)');
    expect(strip.getByText('di halaman ini')).toBeTruthy();
    rerender(<StatStrip label="Ringkasan" items={items} />);
    expect(screen.queryByText('di halaman ini')).toBeNull();
  });
});

describe('EmptyState', () => {
  it('menampilkan judul dan deskripsi; aksi hanya dirender bila diberikan', () => {
    const { rerender } = render(<EmptyState title="Belum ada data" description="Tambahkan dulu" />);
    expect(screen.getByText('Belum ada data')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<EmptyState title="Belum ada data" action={<button>Tambah</button>} />);
    expect(screen.getByRole('button', { name: 'Tambah' })).toBeTruthy();
  });
});
