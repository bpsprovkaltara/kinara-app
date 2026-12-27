import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PegawaiData } from '@/presentation/hooks/use-pegawai';
import type { PegawaiFormInput, UpdatePegawaiFormInput } from '@/shared/validations/pegawai.validation';
import { selectOption } from '../select-option';

type SaveCallbacks = { onSuccess: () => void; onError: (error: Error) => void };

const unit = { id: '00000000-0000-4000-8000-000000000001', name: 'Unit Survei', code: 'SUR' };
const pegawai: PegawaiData = {
  id: 'pegawai-uji',
  userId: 'akun-uji',
  unitKerjaId: unit.id,
  role: 'PEGAWAI',
  nip: '190001012000011001',
  namaLengkap: 'Pegawai Uji',
  email: 'pegawai@test.local',
  nomorHp: '+628123456789',
  jabatan: 'Statistisi Ahli Pertama',
  jenisJabatan: 'FUNGSIONAL',
  golongan: 'III/a',
  tanggalMasuk: '2026-01-10T00:00:00.000Z',
  status: 'AKTIF',
  createdAt: '2026-01-10T00:00:00.000Z',
  updatedAt: '2026-01-10T00:00:00.000Z',
};

const create = mock((_data: PegawaiFormInput, callbacks: SaveCallbacks) => callbacks.onSuccess());
const update = mock((_data: UpdatePegawaiFormInput & { id: string }, callbacks: SaveCallbacks) =>
  callbacks.onSuccess(),
);

let actorRole = 'KEPALA';
mock.module('next-auth/react', () => ({
  useSession: () => ({ data: { user: { pegawai: { role: actorRole } } } }),
}));
mock.module('@/presentation/hooks/use-pegawai', () => ({
  useCreatePegawai: () => ({ mutate: create, isPending: false }),
  useUpdatePegawai: () => ({ mutate: update, isPending: false }),
}));
mock.module('@/presentation/hooks/use-unit-kerja', () => ({
  useUnitKerjaList: () => ({ data: { data: [unit] } }),
}));

const { CreatePegawaiModal } = await import('@/presentation/components/pegawai/create-pegawai-modal');
const { EditPegawaiModal } = await import('@/presentation/components/pegawai/edit-pegawai-modal');

beforeEach(() => {
  actorRole = 'KEPALA';
  create.mockClear();
  update.mockClear();
});

describe('CreatePegawaiModal', () => {
  it('menampilkan validasi form kosong dan tidak membuat pegawai', async () => {
    const onClose = mock(() => {});
    render(<CreatePegawaiModal isOpen onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Simpan Pegawai' }));

    expect(await screen.findByText('Email wajib diisi')).toBeTruthy();
    expect(screen.getByText('NIP harus 18 digit')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('mengirim profil dan akun baru, lalu mereset form setelah berhasil', async () => {
    const onClose = mock(() => {});
    render(<CreatePegawaiModal isOpen onClose={onClose} />);

    fireEvent.change(screen.getByPlaceholderText('email@domain.com'), { target: { value: pegawai.email } });
    fireEvent.change(screen.getByPlaceholderText('Min. 8 karakter, huruf besar, angka, spesial'), {
      target: { value: 'Test1234!' },
    });
    fireEvent.change(screen.getByPlaceholderText('18 digit NIP'), { target: { value: pegawai.nip } });
    fireEvent.change(screen.getByPlaceholderText('Nama lengkap pegawai'), { target: { value: pegawai.namaLengkap } });
    fireEvent.change(screen.getByPlaceholderText('+62812...'), { target: { value: pegawai.nomorHp } });
    await selectOption('Pilih jenis jabatan', 'Fungsional');
    await selectOption('Pilih jabatan', pegawai.jabatan);
    await selectOption('Pilih golongan', 'III/a (Penata Muda)');
    await selectOption('Pilih unit kerja', 'Unit Survei');
    fireEvent.click(screen.getByRole('button', { name: 'Pilih tanggal' }));
    fireEvent.click(screen.getByRole('button', { name: /\b15\b/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Pegawai' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      email: pegawai.email,
      nip: pegawai.nip,
      namaLengkap: pegawai.namaLengkap,
      jenisJabatan: pegawai.jenisJabatan,
      jabatan: pegawai.jabatan,
      golongan: pegawai.golongan,
      unitKerjaId: unit.id,
      nipBps: undefined,
      tanggalMasuk: expect.any(Date),
    }), expect.any(Object));
    expect((screen.getByPlaceholderText('email@domain.com') as HTMLInputElement).value).toBe('');
  });
});

describe('EditPegawaiModal', () => {
  it.each([['KEPALA', false], ['SUPER_ADMIN', true]])('pilihan role Super Admin untuk aktor %s: %s', async (role, tampil) => {
    actorRole = role;
    render(<EditPegawaiModal isOpen onClose={() => {}} pegawai={pegawai} />);
    const trigger = await screen.findByText('Pegawai', { selector: '[data-slot="select-value"]' });
    await act(async () => {
      fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    });
    await screen.findByRole('option', { name: 'Pegawai' });
    expect(screen.queryByRole('option', { name: 'Super Admin' }) !== null).toBe(tampil);
  });

  it('mengisi profil yang dipilih dan menyimpan perubahan ke ID pegawai tersebut', async () => {
    const onClose = mock(() => {});
    render(<EditPegawaiModal isOpen onClose={onClose} pegawai={pegawai} />);

    const nama = screen.getByPlaceholderText('Nama lengkap pegawai') as HTMLInputElement;
    expect(nama.value).toBe(pegawai.namaLengkap);
    expect(screen.getByText(pegawai.nip)).toBeTruthy();
    fireEvent.change(nama, { target: { value: 'Pegawai Survei' } });
    fireEvent.click(screen.getByRole('button', { name: 'Perbarui Pegawai' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      id: pegawai.id,
      nip: pegawai.nip,
      namaLengkap: 'Pegawai Survei',
      tanggalMasuk: new Date('2026-01-10'),
    }), expect.any(Object));
  });

  it('tetap membuka form dan menampilkan galat mutasi', async () => {
    update.mockImplementationOnce((_data, callbacks) => callbacks.onError(new Error('Data pegawai ditolak')));
    const onClose = mock(() => {});
    render(<EditPegawaiModal isOpen onClose={onClose} pegawai={pegawai} />);

    fireEvent.click(screen.getByRole('button', { name: 'Perbarui Pegawai' }));

    expect(await screen.findByText('Data pegawai ditolak')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Edit Data Pegawai' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
