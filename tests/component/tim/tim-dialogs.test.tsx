import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { TimCreateDialog } from '@/presentation/components/tim/tim-create-dialog';
import { TimEditDialog } from '@/presentation/components/tim/tim-edit-dialog';
import {
  CreateTimSchema,
  UpdateTimSchema,
  type CreateTimInput,
  type UpdateTimInput,
} from '@/shared/validations/tim.validation';

const iku = { id: '00000000-0000-4000-8000-000000000020', code: 'IKU-01', name: 'Cakupan Pendataan' };
const ikuBaru = { id: '00000000-0000-4000-8000-000000000021', code: 'IKU-02', name: 'Ketepatan Waktu' };
const ketua = { id: '00000000-0000-4000-8000-000000000022', namaLengkap: 'Ketua Uji', jabatan: 'Statistisi' };
const anggota = {
  id: '00000000-0000-4000-8000-000000000023',
  namaLengkap: 'Anggota Uji',
  nip: '190001012000011002',
  jabatan: 'Statistisi',
  status: 'AKTIF',
};

function setupCreate({ step = 1, pending = false }: { step?: 1 | 2; pending?: boolean } = {}) {
  const onFinalSubmit = mock<(values: CreateTimInput, memberIds: string[]) => void>(() => {});
  function Form() {
    const [currentStep, setStep] = useState(step);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(false);
    const form = useForm<CreateTimInput>({
      resolver: zodResolver(CreateTimSchema),
      defaultValues: { isActive: true, ikuIds: [], ketuaPegawaiId: '' },
    });
    return (
      <TimCreateDialog
        open
        onOpenChange={() => {}}
        createStep={currentStep}
        onStep1Submit={form.handleSubmit(() => setStep(2))}
        onBackToStep1={() => setStep(1)}
        onFinalSubmit={() => onFinalSubmit(form.getValues(), selected ? [anggota.id] : [])}
        register={form.register}
        control={form.control}
        errors={form.formState.errors}
        memberSearchQuery={query}
        onMemberSearchChange={setQuery}
        selectedNewMembers={selected ? [{ pegawai: anggota, isKetua: false }] : []}
        onToggleMember={() => setSelected(!selected)}
        pegawaiOptions={anggota.namaLengkap.toLowerCase().includes(query.toLowerCase()) ? [anggota] : []}
        availablePegawaiCount={1}
        ikuList={[iku]}
        allPegawaiOptions={[ketua]}
        isCreatePending={false}
        isAddAnggotaPending={pending}
        isCreateError={false}
      />
    );
  }
  render(<Form />);
  return onFinalSubmit;
}

function setupEdit() {
  const onSubmit = mock<(values: UpdateTimInput) => void>(() => {});
  function Form() {
    const form = useForm<UpdateTimInput>({
      resolver: zodResolver(UpdateTimSchema),
      defaultValues: { name: 'Tim Survei', isActive: true, ikuIds: [iku.id] },
    });
    return (
      <TimEditDialog
        open
        onOpenChange={() => {}}
        onSubmit={form.handleSubmit(onSubmit)}
        register={form.register}
        control={form.control}
        errors={form.formState.errors}
        namaTim="Tim Survei"
        ikuList={[iku, ikuBaru]}
        isPending={false}
        isError={false}
      />
    );
  }
  render(<Form />);
  return onSubmit;
}

describe('TimCreateDialog', () => {
  it('menahan pengguna di langkah pertama saat IKU belum dipilih', async () => {
    const onFinalSubmit = setupCreate();
    fireEvent.change(screen.getByPlaceholderText('Contoh: Tim Survei Ekonomi'), { target: { value: 'Tim Survei' } });
    fireEvent.click(screen.getByRole('button', { name: 'Selanjutnya' }));

    expect(await screen.findByText('Minimal pilih 1 IKU')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Buat Tim Baru' })).toBeTruthy();
    expect(onFinalSubmit).not.toHaveBeenCalled();
  });

  it('melanjutkan ke pemilihan anggota setelah informasi tim valid', async () => {
    const onFinalSubmit = setupCreate();
    fireEvent.change(screen.getByPlaceholderText('Contoh: Tim Survei Ekonomi'), { target: { value: 'Tim Survei' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'IKU-01 - Cakupan Pendataan' }));
    fireEvent.click(screen.getByText('Pilih ketua tim'));
    fireEvent.click(screen.getByRole('option', { name: /Ketua Uji/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Selanjutnya' }));

    expect(await screen.findByRole('dialog', { name: 'Pilih Anggota Tim Baru' })).toBeTruthy();
    const search = screen.getByPlaceholderText('Cari berdasarkan nama, NIP, atau jabatan...');
    fireEvent.change(search, { target: { value: 'pengawas' } });
    expect(screen.getByText('Tidak Ditemukan')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'Anggota' } });
    fireEvent.click(screen.getByRole('button', { name: /Anggota Uji/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Tim (+1 Akun)' }));

    expect(onFinalSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Tim Survei',
      ikuIds: [iku.id],
      ketuaPegawaiId: ketua.id,
      isActive: true,
    }), [anggota.id]);
  });

  it('menonaktifkan simpan, batal, dan kembali selama anggota disimpan', () => {
    setupCreate({ step: 2, pending: true });
    expect((screen.getByRole('button', { name: 'Menyimpan...' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Batal' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Kembali' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('TimEditDialog', () => {
  it('mengganti IKU lama dan menyimpan status tim nonaktif', async () => {
    const onSubmit = setupEdit();
    const ikuLama = screen.getByRole('checkbox', { name: 'IKU-01 - Cakupan Pendataan' });
    expect(ikuLama.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(ikuLama);
    fireEvent.click(screen.getByRole('checkbox', { name: 'IKU-02 - Ketepatan Waktu' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tim aktif' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Tim Survei',
      ikuIds: [ikuBaru.id],
      isActive: false,
    }), expect.anything()));
  });
});
