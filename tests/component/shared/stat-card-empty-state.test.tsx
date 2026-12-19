import { describe, expect, it } from 'bun:test';
import { render, screen } from '@testing-library/react';
import { Users } from 'lucide-react';
import { EmptyState } from '@/presentation/components/shared/empty-state';
import { StatCard } from '@/presentation/components/shared/stat-card';

describe('StatCard', () => {
  it('menampilkan nilai, subjudul, dan tren; tanda + hanya untuk tren positif', () => {
    const { rerender } = render(<StatCard title="Pegawai" value={42} subtitle="aktif" icon={Users} trend={{ value: '5%', positive: true }} />);
    expect(screen.getByText('42')).toBeTruthy();
    expect(screen.getByText('aktif')).toBeTruthy();
    expect(screen.getByText(/\+5%/)).toBeTruthy();
    rerender(<StatCard title="Pegawai" value={42} icon={Users} trend={{ value: '-5%', positive: false }} />);
    expect(screen.queryByText(/\+-5%/)).toBeNull();
    expect(screen.queryByText('aktif')).toBeNull();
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
