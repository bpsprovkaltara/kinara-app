import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { IKUData, IKUFilters } from '@/presentation/hooks/use-iku';
import type { CreateIKUInput, UpdateIKUInput } from '@/shared/validations/iku.validation';
import { openFilter, selectOption } from '../select-option';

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
const update = mock<(values: UpdateIKUInput & { id: string }) => void>(() => {});
const create = mock((_values: CreateIKUInput, options: { onSuccess: () => void }) => options.onSuccess());

mock.module('@/presentation/hooks/use-iku', () => ({
  useIKUList: useList,
  useCreateIKU: () => ({ mutate: create, isPending: false }),
  useUpdateIKU: () => ({ mutate: update, isPending: false }),
  useDeleteIKU: () => ({ isPending: false }),
}));
mock.module('@/presentation/hooks/use-tim', () => ({ useTimList: () => ({ data: timData }) }));
const usePeriodeList = mock<() => { data?: typeof periodeData; isPending: boolean }>(() => ({
  data: periodeData, isPending: false,
}));
mock.module('@/presentation/hooks/use-periode', () => ({ usePeriodeList }));

const { default: IKUPage } = await import('@/app/(dashboard)/iku/page');

beforeEach(() => {
  create.mockClear();
  update.mockClear();
  useList.mockClear();
  usePeriodeList.mockImplementation(() => ({ data: periodeData, isPending: false }));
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
    openFilter();
    await selectOption('Semua Tim', tim.name);
    expect(useList).toHaveBeenLastCalledWith(expect.objectContaining({
      periodeId: periode.id, timId: tim.id, page: '1',
    }));
  });

  it('menampilkan semua tahun, lalu Reset kembali ke tahun aktif', async () => {
    render(<IKUPage />);
    openFilter();
    await selectOption(`${periode.name} (Aktif)`, 'Semua Tahun');
    expect(useList.mock.lastCall?.[0]).not.toHaveProperty('periodeId');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(useList).toHaveBeenLastCalledWith(expect.objectContaining({ periodeId: periode.id }));
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();
  });

  it('mengirim kata kunci tanpa spasi tepi dan menampilkan hasil kosong', async () => {
    render(<IKUPage />);
    fireEvent.change(screen.getByPlaceholderText('Cari IKU...'), { target: { value: '  kualitas  ' } });

    expect(await screen.findByText('Tidak ditemukan data yang sesuai dengan pencarian.')).toBeTruthy();
    expect(useList).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'kualitas', page: '1' }));
    expect(screen.queryByText(iku.name)).toBeNull();
  });

  it('menunggu periode sebelum mengaktifkan tombol simpan', async () => {
    usePeriodeList.mockImplementation(() => ({ isPending: true }));
    const page = render(<IKUPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah IKU' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Tambah IKU Baru' }));
    const save = dialog.getByRole('button', { name: 'Simpan' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(dialog.getByText('Memuat periode…')).toBeTruthy();

    usePeriodeList.mockImplementation(() => ({ data: periodeData, isPending: false }));
    page.rerender(<IKUPage />);
    await waitFor(() => expect(save.disabled).toBe(false));
    expect(dialog.getByRole('combobox', { name: 'Periode' }).textContent).toContain('Tahun 2026');
    expect(create).not.toHaveBeenCalled();
  });

  it('menyimpan IKU pada periode aktif setelah pilihan tim dikosongkan kembali', async () => {
    render(<IKUPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah IKU' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Tambah IKU Baru' }));
    const form = dialog.getByPlaceholderText('Nama indikator kinerja utama').closest('form')!;
    fireEvent.submit(form);
    expect(await dialog.findByText('Name is required')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();

    fireEvent.change(dialog.getByPlaceholderText('Nama indikator kinerja utama'), { target: { value: 'Ketepatan Waktu' } });
    fireEvent.change(dialog.getByLabelText('Target (%)'), { target: { value: '92' } });
    await selectOption('Tidak ada tim', tim.name);
    await selectOption(tim.name, 'Tidak ada tim');
    await act(async () => {
      fireEvent.submit(form);
    });

    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Ketepatan Waktu', target: 92, periodeId: periode.id, code: undefined, timId: undefined,
    }), expect.any(Object));
    expect(screen.queryByText('Tambah IKU Baru')).toBeNull();
  });

  it('mengirim null ketika pengguna melepas tim pada IKU yang diedit', async () => {
    render(<IKUPage />);
    fireEvent.click(within(screen.getByRole('row', { name: /Cakupan Pendataan/ }))
      .getByRole('button', { name: /Edit IKU/ }));
    const dialog = within(screen.getByRole('dialog', { name: 'Edit IKU' }));
    await selectOption(tim.name, 'Tidak ada tim');
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Simpan Perubahan' }));
    });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ id: iku.id, timId: null }), expect.any(Object));
  });
});
