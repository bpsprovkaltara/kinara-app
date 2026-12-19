import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { IKUData, IKUFilters } from '@/presentation/hooks/use-iku';
import type { CreateIKUInput } from '@/shared/validations/iku.validation';
import { selectOption } from '../select-option';

const periode = { id: '00000000-0000-4000-8000-000000000030', name: 'Tahun 2026', isActive: true };
const tim = { id: '00000000-0000-4000-8000-000000000031', name: 'Tim Survei' };
const iku: IKUData = {
  id: '00000000-0000-4000-8000-000000000032',
  periodeId: periode.id,
  timId: tim.id,
  code: 'IKU-01',
  name: 'Cakupan Pendataan',
  description: 'Cakupan survei wilayah',
  target: 80,
  sortOrder: 1,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  tim,
  _count: { rkKetua: 3 },
};
const list = { data: [iku], total: 25, pagination: { totalPages: 2 } };
const empty = { data: [], total: 0 };
const periodeData = { data: [periode] };
const timData = { data: [tim] };
const useList = mock((filters: IKUFilters) => ({
  data: filters.search ? empty : list,
  isLoading: false,
}));
const create = mock((_values: CreateIKUInput, options: { onSuccess: () => void }) => options.onSuccess());

mock.module('@/presentation/hooks/use-iku', () => ({
  useIKUList: useList,
  useCreateIKU: () => ({ mutate: create, isPending: false }),
  useUpdateIKU: () => ({ isPending: false }),
  useDeleteIKU: () => ({ isPending: false }),
}));
mock.module('@/presentation/hooks/use-tim', () => ({ useTimList: () => ({ data: timData }) }));
mock.module('@/presentation/hooks/use-periode', () => ({ usePeriodeList: () => ({ data: periodeData }) }));

const { default: IKUPage } = await import('@/app/(dashboard)/iku/page');

beforeEach(() => {
  create.mockClear();
  useList.mockClear();
});

describe('halaman IKU', () => {
  it('memuat periode aktif, menampilkan data, dan kembali ke halaman pertama ketika tim disaring', async () => {
    render(<IKUPage />);

    await waitFor(() => expect(useList).toHaveBeenLastCalledWith(expect.objectContaining({
      periodeId: periode.id, page: '1',
    })));
    const row = within(screen.getByRole('row', { name: /Cakupan Pendataan/ }));
    expect(row.getByText('IKU-01')).toBeTruthy();
    expect(row.getByText('Tim Survei')).toBeTruthy();
    expect(row.getByText('80%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(useList).toHaveBeenLastCalledWith(expect.objectContaining({ page: '2' }));
    await selectOption('Semua Tim', tim.name);
    expect(useList).toHaveBeenLastCalledWith(expect.objectContaining({
      periodeId: periode.id, timId: tim.id, page: '1',
    }));
  });

  it('mengirim kata kunci tanpa spasi tepi dan menampilkan hasil kosong', async () => {
    render(<IKUPage />);
    fireEvent.change(screen.getByPlaceholderText('Cari IKU...'), { target: { value: '  kualitas  ' } });

    expect(await screen.findByText('Tidak ditemukan data yang sesuai dengan pencarian.')).toBeTruthy();
    expect(useList).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'kualitas', page: '1' }));
    expect(screen.queryByText(iku.name)).toBeNull();
  });

  it('menyimpan IKU untuk periode aktif setelah pengguna mengisi nama dan target', async () => {
    render(<IKUPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah IKU' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Tambah IKU Baru' }));
    const save = dialog.getByRole('button', { name: 'Simpan' });
    fireEvent.click(save);
    expect(await dialog.findByText('Name is required')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();

    fireEvent.change(dialog.getByPlaceholderText('Nama indikator kinerja utama'), { target: { value: 'Ketepatan Waktu' } });
    fireEvent.change(dialog.getByPlaceholderText('0-100'), { target: { value: '92' } });
    await act(async () => {
      fireEvent.click(save);
    });

    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Ketepatan Waktu', target: 92, periodeId: periode.id, code: undefined, timId: undefined,
    }), expect.any(Object));
    expect(screen.queryByText('Tambah IKU Baru')).toBeNull();
  });
});
