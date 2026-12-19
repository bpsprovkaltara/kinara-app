import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { ProyekCreateDialog } from '@/presentation/components/proyek/proyek-create-dialog';
import { ProyekEditDialog } from '@/presentation/components/proyek/proyek-edit-dialog';
import {
  CreateProyekSchema,
  UpdateProyekSchema,
  type CreateProyekInput,
  type UpdateProyekInput,
} from '@/shared/validations/proyek.validation';
import { selectOption } from '../select-option';

const rk = { id: '00000000-0000-4000-8000-000000000010', code: 'RK-01', name: 'Pendataan' };
const pic = { id: '00000000-0000-4000-8000-000000000011', namaLengkap: 'Pegawai Uji', jabatan: 'Statistisi' };

function setupCreate() {
  const onSubmit = mock<(values: CreateProyekInput) => void>(() => {});
  function Form() {
    const form = useForm<CreateProyekInput>({
      resolver: zodResolver(CreateProyekSchema),
      defaultValues: { name: '', status: 'DRAFT' },
    });
    return (
      <ProyekCreateDialog
        open
        onOpenChange={() => {}}
        onSubmit={form.handleSubmit(onSubmit)}
        register={form.register}
        control={form.control}
        errors={form.formState.errors}
        setValue={form.setValue}
        rkKetuaId={form.watch('rkKetuaId')}
        rkKetuaList={[rk]}
        picList={[pic]}
        isPending={false}
        isError={false}
      />
    );
  }
  render(<Form />);
  return onSubmit;
}

function setupEdit({ pending = false, failed = false } = {}) {
  const onSubmit = mock<(values: UpdateProyekInput) => void>(() => {});
  const onOpenChange = mock<(open: boolean) => void>(() => {});
  function Form() {
    const form = useForm<UpdateProyekInput>({
      resolver: zodResolver(UpdateProyekSchema),
      defaultValues: { code: 'PRY-07', name: 'Proyek Survei', status: 'DRAFT', picId: pic.id },
    });
    return (
      <ProyekEditDialog
        open
        onOpenChange={onOpenChange}
        onSubmit={form.handleSubmit(onSubmit)}
        register={form.register}
        control={form.control}
        errors={form.formState.errors}
        proyekCode="PRY-07"
        picList={[pic]}
        isPending={pending}
        isError={failed}
      />
    );
  }
  render(<Form />);
  return { onSubmit, onOpenChange };
}

describe('ProyekCreateDialog', () => {
  it('menolak nama kosong dan menonaktifkan PIC sebelum RK Ketua dipilih', async () => {
    const onSubmit = setupCreate();

    expect(screen.getByText('Pilih RK Ketua terlebih dahulu').closest('button')?.disabled)
      .toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Proyek' }));

    expect(await screen.findByText('Name is required')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('mengirim RK Ketua, PIC, dan kode yang dinormalisasi', async () => {
    const onSubmit = setupCreate();
    fireEvent.change(screen.getByPlaceholderText('Nama proyek'), { target: { value: 'Survei Harga' } });
    fireEvent.change(screen.getByPlaceholderText('Auto-generated (misal: PRY-01)'), { target: { value: 'pry-12' } });
    await selectOption('Pilih RK Ketua', 'RK-01 - Pendataan');
    await selectOption('Pilih Pegawai', 'Pegawai Uji - Statistisi');
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Proyek' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({
      name: 'Survei Harga',
      code: 'PRY-12',
      rkKetuaId: rk.id,
      picId: pic.id,
      status: 'DRAFT',
      description: '',
    }, expect.anything()));
  });
});

describe('ProyekEditDialog', () => {
  it('menampilkan proyek yang diedit dan menyimpan perubahan nama serta status', async () => {
    const { onSubmit } = setupEdit();
    expect(screen.getByText('Ubah informasi proyek PRY-07.')).toBeTruthy();
    const name = screen.getByPlaceholderText('Nama proyek') as HTMLInputElement;
    expect(name.value).toBe('Proyek Survei');
    fireEvent.change(name, { target: { value: 'Proyek Statistik' } });
    await selectOption('Draft', 'Berjalan');
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      code: 'PRY-07',
      name: 'Proyek Statistik',
      status: 'BERJALAN',
      picId: pic.id,
    }), expect.anything()));
  });

  it('menampilkan galat mutasi dan membolehkan pengguna membatalkan', () => {
    const { onSubmit, onOpenChange } = setupEdit({ failed: true });

    expect(screen.getByText('Gagal mengubah proyek. Silakan coba lagi.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('menonaktifkan penyimpanan selama mutasi berjalan', () => {
    setupEdit({ pending: true });
    expect((screen.getByRole('button', { name: 'Menyimpan...' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
