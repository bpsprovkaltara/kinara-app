import { describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MultiSelectCombobox } from '@/presentation/components/shared/multi-select-combobox';
import { TagsInput } from '@/presentation/components/shared/tags-input';

mock.module('@/presentation/hooks/use-bahan', () => ({
  useBahanTags: () => ({ data: { data: ['survei', 'laporan'] }, isFetching: false }),
}));
const { CreatableTagsSelect } = await import('@/presentation/components/shared/creatable-tags-select');

describe('TagsInput', () => {
  it('menormalkan dan menghapus duplikasi tag yang dimasukkan sekaligus', () => {
    const onChange = mock<(value: string[]) => void>(() => {});
    render(<TagsInput value={['survei']} onChange={onChange} />);

    const input = screen.getByPlaceholderText('Ketik tag lalu Enter atau koma') as HTMLInputElement;
    fireEvent.change(input, { target: { value: ' Survei, LAPORAN; laporan ' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith(['survei', 'laporan']);
    expect(input.value).toBe('');
  });

  it('menghapus tag terakhir dengan Backspace ketika kolom kosong', () => {
    const onChange = mock<(value: string[]) => void>(() => {});
    render(<TagsInput value={['survei', 'laporan']} onChange={onChange} />);
    fireEvent.keyDown(screen.getByPlaceholderText('Ketik tag lalu Enter atau koma'), { key: 'Backspace' });
    expect(onChange).toHaveBeenCalledWith(['survei']);
  });
});

describe('MultiSelectCombobox', () => {
  it('mencari lewat deskripsi, menambahkan pilihan, dan menghapusnya lagi', async () => {
    const options = [
      { value: '1', label: 'Pegawai Pertama', description: 'Statistisi' },
      { value: '2', label: 'Pegawai Kedua', description: 'Pranata Komputer' },
    ];
    function Form() {
      const [value, setValue] = useState<string[]>([]);
      return <MultiSelectCombobox options={options} value={value} onChange={setValue} />;
    }
    render(<Form />);

    await act(async () => {
      fireEvent.click(screen.getByText('Pilih opsi...'));
    });
    fireEvent.change(screen.getByPlaceholderText('Cari...'), { target: { value: 'pranata' } });
    expect(screen.queryByRole('option', { name: /Pegawai Pertama/ })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: /Pegawai Kedua/ }));

    expect(screen.queryByText('Pilih opsi...')).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: /Pegawai Kedua/ }));
    expect(screen.getByText('Pilih opsi...')).toBeTruthy();
  });
});

describe('CreatableTagsSelect', () => {
  it('memilih saran dan membuat tag baru tanpa menduplikasi tag terpilih', async () => {
    const onChange = mock<(value: string[]) => void>(() => {});
    function Form() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <CreatableTagsSelect unitKerjaId="unit-uji" value={value} onChange={(tags) => {
          onChange(tags);
          setValue(tags);
        }} />
      );
    }
    render(<Form />);

    await act(async () => {
      fireEvent.click(screen.getByText('Pilih atau buat tag...'));
    });
    fireEvent.click(screen.getByRole('option', { name: 'survei' }));
    const input = screen.getByPlaceholderText('Cari tag...');
    fireEvent.change(input, { target: { value: '  SURVEI  ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.change(input, { target: { value: '  Semester II  ' } });
    fireEvent.click(screen.getByRole('option', { name: 'Create “semester ii”' }));
    expect(onChange).toHaveBeenLastCalledWith(['survei', 'semester ii']);
    expect(screen.getByRole('button', { name: 'Hapus tag survei' })).toBeTruthy();
  });
});
