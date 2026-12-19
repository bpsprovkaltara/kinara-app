import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { FileDropzone, type UploadedFileInfo } from '@/presentation/components/shared/file-dropzone';

describe('FileDropzone', () => {
  it('menolak format yang tidak didukung sebelum memanggil pengunggah', () => {
    const onUpload = mock<(file: File) => Promise<UploadedFileInfo>>(async () => ({
      filePath: '/berkas-uji',
      fileName: 'bukti.pdf',
    }));
    render(<FileDropzone onUpload={onUpload} />);

    const file = new File(['contoh'], 'bukti.txt', { type: 'text/plain' });
    fireEvent.drop(screen.getByRole('button', { name: /Seret file/ }), { dataTransfer: { files: [file] } });

    expect(screen.getByText(/Format file tidak didukung/)).toBeTruthy();
    expect(onUpload).not.toHaveBeenCalled();
  });

  it('mengunggah file yang dijatuhkan, menampilkan metadata, dan menghapus pilihan', async () => {
    const uploaded = { filePath: '/berkas-uji', fileName: 'bukti.pdf', sizeBytes: 2048 };
    const onUpload = mock<(file: File) => Promise<UploadedFileInfo>>(async () => uploaded);
    function Form() {
      const [value, setValue] = useState<UploadedFileInfo | null>(null);
      return (
        <FileDropzone
          value={value}
          onUpload={async (file) => {
            const result = await onUpload(file);
            setValue(result);
            return result;
          }}
          onClear={() => setValue(null)}
        />
      );
    }
    render(<Form />);

    const file = new File(['contoh'], 'bukti.pdf', { type: 'application/pdf' });
    fireEvent.drop(screen.getByRole('button', { name: /Seret file/ }), { dataTransfer: { files: [file] } });

    expect(await screen.findByText('bukti.pdf')).toBeTruthy();
    expect(screen.getByText('2.0 KB')).toBeTruthy();
    expect(onUpload).toHaveBeenCalledWith(file);
    fireEvent.click(screen.getByRole('button', { name: 'Hapus file' }));
    expect(screen.getByRole('button', { name: /Seret file/ })).toBeTruthy();
  });

  it('menampilkan pesan galat dan mengaktifkan kembali area unggah', async () => {
    const onUpload = mock<(file: File) => Promise<UploadedFileInfo>>(async () => {
      throw new Error('Unggahan gagal diproses');
    });
    render(<FileDropzone onUpload={onUpload} />);

    const file = new File(['contoh'], 'bukti.pdf', { type: 'application/pdf' });
    fireEvent.drop(screen.getByRole('button', { name: /Seret file/ }), { dataTransfer: { files: [file] } });
    expect(screen.getByRole('button', { name: /Mengunggah/ }).tabIndex).toBe(-1);

    expect(await screen.findByText('Unggahan gagal diproses')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Seret file/ }).tabIndex).toBe(0);
  });
});
