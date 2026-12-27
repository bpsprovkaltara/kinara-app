import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen } from '@testing-library/react';
import { TaskTableView } from '@/presentation/components/task/task-table-view';

const TASK = { id: 'akt-1', code: 'AKT-001', name: 'Catatan harian', status: 'TODO', startDate: '2026-12-27' };

describe('TaskTableView: kolom Aksi', () => {
  it('menempel di kanan agar tombol bukti dukung terlihat tanpa menggulir tabel', () => {
    const onPelaksanaan = mock(() => {});
    render(<TaskTableView tasks={[TASK]} isLoading={false} onPelaksanaan={onPelaksanaan} />);

    const button = screen.getByRole('button', { name: 'Pelaksanaan dan bukti dukung' });
    for (const cell of [button.closest('td'), screen.getByRole('columnheader', { name: 'Aksi' })]) {
      expect(cell?.className).toContain('sticky');
      expect(cell?.className).toContain('right-0');
    }

    fireEvent.click(button);
    expect(onPelaksanaan).toHaveBeenCalledWith(TASK);
  });
});
