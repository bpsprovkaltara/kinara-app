import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StatusKeanggotaanDialog } from '@/presentation/components/shared/status-keanggotaan-dialog';

const member = {
  id: 'a1',
  status: 'SESUAI' as const,
  catatan: null,
  pegawai: { id: 'p1', nip: '199001012020011001', namaLengkap: 'Budi Santoso', jabatan: 'Statistisi' },
};

function setup(overrides: Partial<Parameters<typeof StatusKeanggotaanDialog>[0]> = {}) {
  const onOpenChange = mock((_open: boolean) => {});
  const onSubmitStatus = mock(async (_status: 'SESUAI' | 'TIDAK_AKTIF', _catatan?: string | null) => {});
  render(
    <StatusKeanggotaanDialog open onOpenChange={onOpenChange} member={member} onSubmitStatus={onSubmitStatus} {...overrides} />,
  );
  return { onOpenChange, onSubmitStatus };
}

describe('StatusKeanggotaanDialog', () => {
  it('tidak merender apa pun tanpa anggota', () => {
    setup({ member: null });
    expect(screen.queryByText('Ubah Status Lapangan')).toBeNull();
  });

  it('menampilkan identitas anggota yang dipilih', () => {
    setup();
    expect(screen.getAllByText(/Budi Santoso/).length).toBeGreaterThan(0);
    expect(screen.getByText(/NIP: 199001012020011001/)).toBeTruthy();
  });

  it('mengirim status bawaan dengan catatan null lalu menutup dialog', async () => {
    const { onOpenChange, onSubmitStatus } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Status' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSubmitStatus).toHaveBeenCalledWith('SESUAI', null);
  });

  it('mengirim catatan yang diketik', async () => {
    const { onSubmitStatus } = setup();
    fireEvent.change(screen.getByLabelText(/Catatan/), { target: { value: 'sedang tugas belajar' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Status' }));
    await waitFor(() => expect(onSubmitStatus).toHaveBeenCalledWith('SESUAI', 'sedang tugas belajar'));
  });

  it('menolak catatan lebih dari 1000 karakter dan tidak memanggil onSubmitStatus', async () => {
    const { onSubmitStatus } = setup();
    fireEvent.change(screen.getByLabelText(/Catatan/), { target: { value: 'x'.repeat(1001) } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Status' }));
    expect(await screen.findByText('Catatan terlalu panjang')).toBeTruthy();
    expect(onSubmitStatus).not.toHaveBeenCalled();
  });

  it('tetap terbuka bila penyimpanan gagal', async () => {
    const onSubmitStatus = mock(async () => {
      throw new Error('gagal');
    });
    const { onOpenChange } = setup({ onSubmitStatus });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Status' }));
    await waitFor(() => expect(onSubmitStatus).toHaveBeenCalled());
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('menampilkan galat dari pemanggil dan menonaktifkan tombol saat memuat', () => {
    setup({ error: 'Gagal menyimpan', isLoading: true });
    expect(screen.getByText('Gagal menyimpan')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Batal' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Menyimpan...')).toBeTruthy();
  });

  it('Batal menutup dialog tanpa menyimpan', () => {
    const { onOpenChange, onSubmitStatus } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSubmitStatus).not.toHaveBeenCalled();
  });
});
