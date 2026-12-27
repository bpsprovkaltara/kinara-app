import { describe, expect, it, vi } from 'bun:test';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TaskToolbar, type TaskToolbarProps } from '@/presentation/components/task/task-toolbar';

const noop = () => {};

function renderToolbar(overrides: Partial<TaskToolbarProps> = {}) {
  render(
    <TaskToolbar
      activeView="table"
      onViewChange={noop}
      onViewTabKeyDown={noop}
      searchQuery=""
      onSearchChange={noop}
      statusFilter="all"
      onStatusFilterChange={noop}
      kegiatanFilter="all"
      onKegiatanFilterChange={noop}
      timFilter="all"
      onTimFilterChange={noop}
      siklusFilter="all"
      onSiklusFilterChange={noop}
      assigneeScope="all"
      onAssigneeScopeChange={noop}
      groupByTim={false}
      onGroupByTimChange={noop}
      isKetuaTim={false}
      hasFilter={false}
      onResetFilter={noop}
      filteredCount={20}
      totalAktivitas={45}
      kegiatanOptions={[]}
      timOptions={[]}
      siklusOptions={[]}
      {...overrides}
    />,
  );
  return within(screen.getByRole('group', { name: 'Filter status' }));
}

describe('TaskToolbar — filter status dengan jumlah', () => {
  it('menampilkan keenam status dengan jumlahnya, 0 bila tidak ada', () => {
    const status = renderToolbar({ statusCounts: { TODO: 30, IN_PROGRESS: 4, DONE: 11 } });
    expect(status.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'To Do30', 'In Progress4', 'Review0', 'Revisi0', 'Selesai11', 'Blocked0',
    ]);
  });

  it('menyaring saat diketuk dan melepas filter saat status aktif diketuk lagi', () => {
    const onStatusFilterChange = vi.fn();
    const status = renderToolbar({ statusFilter: 'DONE', onStatusFilterChange });

    const selesai = status.getByRole('button', { name: /^Selesai/ });
    expect(selesai.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(selesai);
    expect(onStatusFilterChange).toHaveBeenLastCalledWith('all');
    fireEvent.click(status.getByRole('button', { name: /^Blocked/ }));
    expect(onStatusFilterChange).toHaveBeenLastCalledWith('BLOCKED');
  });

  it('tanpa jumlah, status tetap bisa dipilih dan tidak menampilkan angka', () => {
    const status = renderToolbar();
    expect(status.getByRole('button', { name: 'To Do' })).toBeTruthy();
  });

  it('tombol Kirim dan Tambah mempertahankan nama lengkapnya', () => {
    renderToolbar({ onCreate: noop, onBulkKirimKipapp: noop, kipappReadyCount: 2 });
    expect(screen.getByRole('button', { name: 'Tambah Aktivitas' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kirim semua yang siap dikirim' })).toBeTruthy();
  });
});
