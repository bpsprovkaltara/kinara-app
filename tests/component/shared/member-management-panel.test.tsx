import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemberManagementPanel } from '@/presentation/components/shared/member-management-panel';

const pegawai = (id: string, nama: string) => ({ id, nip: `19900101202001100${id}`, namaLengkap: nama, jabatan: 'Statistisi' });
const members = [
  { id: 'a1', isKetua: true, createdAt: '2026-01-01', pegawai: pegawai('1', 'Budi Santoso'), status: 'SESUAI' as const },
  { id: 'a2', isKetua: false, createdAt: '2026-01-02', pegawai: pegawai('2', 'Siti Aminah'), status: 'TIDAK_AKTIF' as const },
  { id: 'a3', isKetua: false, createdAt: '2026-01-03', pegawai: pegawai('3', 'Andi Wijaya'), status: 'SESUAI' as const },
];

function setup(props: Partial<Parameters<typeof MemberManagementPanel>[0]> = {}) {
  const onAddMember = mock(() => {});
  const onRemoveMember = mock((_id: string) => {});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemberManagementPanel timId="t1" timName="Tim Sensus" members={members} onAddMember={onAddMember} onRemoveMember={onRemoveMember} {...props} />
    </QueryClientProvider>,
  );
  return { onAddMember, onRemoveMember, ...view };
}

async function openMenu(nama: string) {
  const row = screen.getByText(nama).closest('tr') as HTMLElement;
  const trigger = row.querySelector('[aria-label="Menu anggota"]') as HTMLElement;
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
}

describe('MemberManagementPanel', () => {
  it('menampilkan status memuat dan galat sebagai pengganti daftar', () => {
    const { unmount } = setup({ isLoading: true });
    expect(screen.getByText('Memuat anggota tim...')).toBeTruthy();
    expect(screen.queryByText('Budi Santoso')).toBeNull();
    unmount();
    setup({ isError: true });
    expect(screen.getByText('Gagal memuat anggota tim')).toBeTruthy();
  });

  it('menghitung total, ketua, dan anggota serta menampilkan jumlah baris', () => {
    setup();
    expect(screen.getByText('Total Anggota').nextElementSibling?.textContent).toBe('3');
    expect(screen.getByText('Ketua Tim', { selector: 'dt' }).nextElementSibling?.textContent).toBe('1');
    expect(screen.getByText(/Menampilkan 3 dari 3 anggota/)).toBeTruthy();
  });

  it('mencari berdasarkan nama; hasil kosong menawarkan reset filter', () => {
    setup();
    const search = screen.getByPlaceholderText('Cari nama, NIP, atau jabatan...');
    fireEvent.change(search, { target: { value: 'siti' } });
    expect(screen.queryByText('Budi Santoso')).toBeNull();
    expect(screen.getByText('Siti Aminah')).toBeTruthy();
    expect(screen.getByText(/Menampilkan 1 dari 3 anggota/)).toBeTruthy();
    fireEvent.change(search, { target: { value: 'tidak-ada' } });
    expect(screen.getByText('Tidak Ditemukan')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Filter' }));
    expect(screen.getByText('Budi Santoso')).toBeTruthy();
  });

  it('daftar benar-benar kosong mengajak menambah anggota pertama', () => {
    const { onAddMember } = setup({ members: [] });
    expect(screen.getByText('Belum Ada Anggota')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Tambah Anggota/ })[0]);
    expect(onAddMember).toHaveBeenCalledTimes(1);
  });

  it('menandai ketua dan status lapangan dengan teks, bukan warna saja', () => {
    setup();
    expect(screen.getAllByText('Tidak Aktif').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sesuai').length).toBeGreaterThan(0);
  });

  it('tanpa callback opsional menu hanya berisi Keluarkan dari Tim, dan itu memanggil onRemoveMember', async () => {
    const { onRemoveMember } = setup();
    await openMenu('Siti Aminah');
    expect(await screen.findByText('Keluarkan dari Tim')).toBeTruthy();
    expect(screen.queryByText('Jadikan Ketua')).toBeNull();
    expect(screen.queryByText('Ubah Status Lapangan')).toBeNull();
    fireEvent.click(screen.getByText('Keluarkan dari Tim'));
    expect(onRemoveMember).toHaveBeenCalledWith('a2');
  });

  it('Jadikan Ketua muncul bila onToggleRole ada dan memanggilnya dengan peran terbalik', async () => {
    const onToggleRole = mock(async (_id: string, _isKetua: boolean) => {});
    setup({ onToggleRole });
    await openMenu('Siti Aminah');
    fireEvent.click(await screen.findByText('Jadikan Ketua'));
    await waitFor(() => expect(onToggleRole).toHaveBeenCalledWith('a2', true));
  });

  it('label aksi status mengikuti status lapangan anggota', async () => {
    const onChangeStatus = mock((_id: string) => {});
    setup({ onChangeStatus });
    await openMenu('Siti Aminah');
    fireEvent.click(await screen.findByText('Tandai Sesuai'));
    expect(onChangeStatus).toHaveBeenCalledWith('a2');
    expect(screen.queryByText('Ubah Status Lapangan')).toBeNull();
  });

  it('anggota berstatus Sesuai ditawari Ubah Status Lapangan', async () => {
    setup({ onChangeStatus: () => {} });
    await openMenu('Budi Santoso');
    expect(await screen.findByText('Ubah Status Lapangan')).toBeTruthy();
  });
});
