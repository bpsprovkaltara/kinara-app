import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AddMemberDialog } from '@/presentation/components/shared/add-member-dialog';
import { RemoveMemberDialog } from '@/presentation/components/shared/remove-member-dialog';

const pegawai = { id: 'p1', nip: '190001012000011001', namaLengkap: 'Pegawai Pertama', jabatan: 'Statistisi' };
const calon = { id: 'p2', nip: '190001012000011002', namaLengkap: 'Pegawai Kedua', jabatan: 'Pranata Komputer' };
const member = { id: 'anggota-1', pegawai, isKetua: true };

describe('AddMemberDialog', () => {
  it('mencegah duplikasi anggota, menyaring calon, dan mereset pilihan setelah berhasil', async () => {
    const onAddMembers = mock<Parameters<typeof AddMemberDialog>[0]['onAddMembers']>(async () => {});
    render(
      <AddMemberDialog
        open
        entityName="Tim Survei"
        onOpenChange={() => {}}
        availablePegawai={[pegawai, calon]}
        currentMembers={[member]}
        onAddMembers={onAddMembers}
      />,
    );

    const joined = screen.getByRole('button', { name: /Pegawai Pertama.*Sudah Bergabung/ }) as HTMLButtonElement;
    expect(joined.disabled).toBe(true);
    const search = screen.getByPlaceholderText('Cari berdasarkan nama, NIP, atau jabatan...');
    fireEvent.change(search, { target: { value: 'pranata' } });
    expect(screen.queryByRole('button', { name: /Pegawai Pertama.*Sudah Bergabung/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Pegawai Kedua/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Tambah (1)' }));

    expect(await screen.findByText('Berhasil ditambahkan!')).toBeTruthy();
    expect(onAddMembers).toHaveBeenCalledWith([{ pegawaiId: calon.id, isKetua: false }]);
    expect((search as HTMLInputElement).value).toBe('');
    expect((screen.getByRole('button', { name: 'Tambah' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('meneruskan perubahan peran dan pengeluaran menggunakan ID keanggotaan', async () => {
    const onToggleRole = mock<(id: string, isKetua: boolean) => Promise<void>>(async () => {});
    const onRemoveMember = mock<(id: string) => Promise<void>>(async () => {});
    render(
      <AddMemberDialog
        open
        entityName="Tim Survei"
        onOpenChange={() => {}}
        availablePegawai={[]}
        currentMembers={[member]}
        onAddMembers={async () => {}}
        onToggleRole={onToggleRole}
        onRemoveMember={onRemoveMember}
      />,
    );

    fireEvent.click(screen.getByTitle('Jadikan Anggota'));
    await waitFor(() => expect((screen.getByTitle('Keluarkan Pegawai Pertama') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTitle('Keluarkan Pegawai Pertama'));
    await waitFor(() => expect((screen.getByTitle('Jadikan Anggota') as HTMLButtonElement).disabled).toBe(false));
    expect(onToggleRole).toHaveBeenCalledWith(member.id, false);
    expect(onRemoveMember).toHaveBeenCalledWith(member.id);
  });
});

describe('RemoveMemberDialog', () => {
  it('meminta konfirmasi sebelum mengeluarkan anggota dan menutup dialog setelah berhasil', async () => {
    const onRemove = mock<(id: string) => Promise<void>>(async () => {});
    const onOpenChange = mock<(open: boolean) => void>(() => {});
    render(<RemoveMemberDialog open member={member} timName="Tim Survei" onRemove={onRemove} onOpenChange={onOpenChange} />);

    expect(screen.getByText(pegawai.namaLengkap, { selector: 'p' })).toBeTruthy();
    expect(screen.getByText('Ketua')).toBeTruthy();
    const submit = screen.getByRole('button', { name: 'Keluarkan dari Tim' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: /Saya memahami konsekuensi/ }));
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onRemove).toHaveBeenCalledWith(member.id);
  });

  it('tetap terbuka saat pengeluaran gagal dan menampilkan galat dari pemanggil', async () => {
    const onRemove = mock<(id: string) => Promise<void>>(async () => { throw new Error('gagal'); });
    const onOpenChange = mock<(open: boolean) => void>(() => {});
    const { rerender } = render(
      <RemoveMemberDialog open member={member} timName="Tim Survei" onRemove={onRemove} onOpenChange={onOpenChange} />,
    );
    fireEvent.click(screen.getByRole('checkbox', { name: /Saya memahami konsekuensi/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Keluarkan dari Tim' }));
    await waitFor(() => expect(onRemove).toHaveBeenCalledWith(member.id));

    rerender(
      <RemoveMemberDialog
        open member={member} timName="Tim Survei" onRemove={onRemove} onOpenChange={onOpenChange}
        error="Anggota gagal dikeluarkan"
      />,
    );
    expect(screen.getByText('Anggota gagal dikeluarkan')).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
