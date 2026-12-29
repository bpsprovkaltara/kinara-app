import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { TaskCreateSheet } from '@/presentation/components/task/task-create-sheet';
import { TaskEditSheet } from '@/presentation/components/task/task-edit-sheet';
import {
  createAktivitasSchema,
  updateAktivitasSchema,
  type CreateAktivitasInput,
  type UpdateAktivitasInput,
} from '@/shared/validations/aktivitas.validation';

const noop = () => {};

function setupCreate() {
  const onSubmit = mock<(values: CreateAktivitasInput) => void>(noop);
  function Form() {
    const form = useForm<CreateAktivitasInput>({
      resolver: zodResolver(createAktivitasSchema),
      defaultValues: { status: 'TODO', name: 'Rekap demo', dueDate: '2026-12-10' },
    });
    return (
      <TaskCreateSheet
        open onOpenChange={noop} createForm={form} onSubmit={form.handleSubmit((v) => onSubmit(v))}
        kegiatanList={[]} selectedKegiatanId="" onKegiatanChange={noop}
        isPending={false} isError={false} catatSaja onCatatSajaChange={noop}
      />
    );
  }
  render(<Form />);
  return onSubmit;
}

function setupEdit() {
  const onSubmit = mock<(values: UpdateAktivitasInput) => void>(noop);
  function Form() {
    const form = useForm<UpdateAktivitasInput>({
      resolver: zodResolver(updateAktivitasSchema),
      defaultValues: { name: 'Rekap demo', status: 'TODO', startDate: '2026-12-01', dueDate: '2026-12-10' },
    });
    return (
      <TaskEditSheet
        open onOpenChange={noop} editForm={form} onSubmit={form.handleSubmit((v) => onSubmit(v))}
        statusOptions={[{ value: 'TODO', label: 'To Do' }]} isPending={false} isError={false}
      />
    );
  }
  render(<Form />);
  return onSubmit;
}

describe('tanggal di form aktivitas', () => {
  it('Tambah Aktivitas menyimpan tenggat yang dipilih', async () => {
    const onSubmit = setupCreate();
    fireEvent.click(screen.getByRole('button', { name: 'Tenggat 10 Des 2026' }));
    fireEvent.click(screen.getByRole('button', { name: /15 Desember 2026/ }));
    fireEvent.submit(document.getElementById('create-aktivitas-form')!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ dueDate: '2026-12-15' })));
  });

  it('Tambah Aktivitas boleh tanpa tenggat', async () => {
    const onSubmit = setupCreate();
    fireEvent.click(screen.getByRole('button', { name: 'Hapus tanggal' }));
    fireEvent.submit(document.getElementById('create-aktivitas-form')!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ dueDate: '' })));
  });

  it('Edit Aktivitas mempertahankan mulai dan mengosongkan tenggat menjadi null', async () => {
    const onSubmit = setupEdit();
    expect(screen.getByRole('button', { name: 'Mulai 01 Des 2026' })).toBeTruthy();
    // Tombol hapus kedua milik Tenggat.
    fireEvent.click(screen.getAllByRole('button', { name: 'Hapus tanggal' })[1]);
    fireEvent.submit(document.getElementById('edit-aktivitas-form')!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ startDate: '2026-12-01', dueDate: null }),
    ));
  });
});
