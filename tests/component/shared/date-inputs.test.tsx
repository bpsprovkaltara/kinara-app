import { describe, expect, it, mock } from 'bun:test';
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { DateRangePicker } from '@/presentation/components/registry-ui/date-range-picker';
import { DateField } from '@/presentation/components/shared/date-field';
import { DateTimePicker } from '@/presentation/components/shared/date-time-picker';

describe('DateField', () => {
  function setup(awal: string) {
    const onChange = mock<(value: string) => void>(() => {});
    function Form() {
      const [value, setValue] = useState(awal);
      return (
        <DateField
          id="tenggat"
          label="Tenggat"
          value={value}
          onChange={(v) => { onChange(v); setValue(v); }}
        />
      );
    }
    render(<Form />);
    return onChange;
  }

  it('memilih tanggal menghasilkan string yyyy-MM-dd hari yang sama', () => {
    const onChange = setup('2026-12-10');
    // Nama tombol memuat label dan tanggal terpilih, bukan salah satunya.
    fireEvent.click(screen.getByRole('button', { name: 'Tenggat 10 Des 2026' }));
    fireEvent.click(screen.getByRole('button', { name: /15 Desember 2026/ }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-15');
    expect(screen.getByText('15 Des 2026')).toBeTruthy();
  });

  it('kalender terbuka di bulan tanggal tersimpan, bukan bulan ini', () => {
    setup('2025-03-31');
    fireEvent.click(screen.getByRole('button', { name: 'Tenggat 31 Mar 2025' }));
    expect(screen.getByRole('grid', { name: 'Maret 2025' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /31 Maret 2025/ }).getAttribute('data-selected-single')).toBe('true');
  });

  it('tanggal bisa dikosongkan', () => {
    const onChange = setup('2026-12-10');
    fireEvent.click(screen.getByRole('button', { name: 'Hapus tanggal' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(screen.getByRole('button', { name: 'Tenggat Pilih tanggal' })).toBeTruthy();
  });

  it('menandai isian tidak valid', () => {
    render(<DateField id="tanggal" label="Tanggal" value="" onChange={() => {}} invalid />);
    expect(screen.getByRole('button', { name: /^Tanggal/ }).getAttribute('aria-invalid')).toBe('true');
  });
});

describe('DateRangePicker', () => {
  it('kalender terbuka di bulan awal rentang tersimpan', () => {
    render(<DateRangePicker range={{ from: new Date(2025, 2, 5), to: new Date(2025, 3, 2) }} />);
    fireEvent.click(screen.getByRole('button', { name: /05 Mar/ }));
    expect(screen.getByRole('grid', { name: 'Maret 2025' })).toBeTruthy();
    expect(screen.getByRole('grid', { name: 'April 2025' })).toBeTruthy();
  });
});

describe('DateTimePicker', () => {
  const min = new Date(2026, 11, 10, 9, 2);

  function setup(awal = '') {
    const onChange = mock<(value: string) => void>(() => {});
    function Form() {
      const [value, setValue] = useState(awal);
      return (
        <DateTimePicker value={value} onChange={(v) => { onChange(v); setValue(v); }} min={min} />
      );
    }
    render(<Form />);
    return onChange;
  }

  async function pilih(kolom: 'Jam' | 'Menit', opsi: string) {
    await act(async () => {
      fireEvent.pointerDown(screen.getByRole('combobox', { name: kolom, hidden: true }), {
        button: 0, ctrlKey: false, pointerType: 'mouse',
      });
    });
    const option = await screen.findByRole('option', { name: opsi });
    const nonaktif = option.getAttribute('aria-disabled') === 'true';
    await act(async () => { fireEvent.click(option); });
    return nonaktif;
  }

  it('memilih hari mengisi 08.00, lalu jam dan menit bisa diganti', async () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Pilih tanggal dan jam' }));
    expect((screen.getByRole('combobox', { name: 'Jam' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /15 Desember 2026/ }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-15T08:00');

    await pilih('Jam', '13');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-15T13:00');
    await pilih('Menit', '30');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-15T13:30');
    expect(screen.getByText('15 Des 2026, 13.30')).toBeTruthy();
  });

  it('hari dan jam yang sudah lewat tidak bisa dipilih', async () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Pilih tanggal dan jam' }));
    expect((screen.getByRole('button', { name: /\b9 Desember 2026/ }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /10 Desember 2026/ }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-10T09:05');
    expect(await pilih('Jam', '08')).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith('2026-12-10T09:05');
  });
});
