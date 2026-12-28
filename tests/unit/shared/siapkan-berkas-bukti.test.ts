import { describe, expect, it } from 'bun:test';
import { siapkanBerkasBukti, ukuranFoto } from '@/shared/utils/siapkan-berkas-bukti';

describe('ukuranFoto', () => {
  it('membatasi sisi terpanjang 1920 px dengan rasio tetap', () => {
    expect(ukuranFoto(4000, 3000)).toEqual({ width: 1920, height: 1440 });
    expect(ukuranFoto(3000, 4000)).toEqual({ width: 1440, height: 1920 });
  });

  it('tidak memperbesar foto kecil dan tidak menghasilkan sisi nol', () => {
    expect(ukuranFoto(800, 600)).toEqual({ width: 800, height: 600 });
    expect(ukuranFoto(20000, 2)).toEqual({ width: 1920, height: 1 });
  });
});

describe('siapkanBerkasBukti', () => {
  it('meneruskan berkas selain JPEG apa adanya', async () => {
    const pdf = new File(['x'], 'laporan.pdf', { type: 'application/pdf' });
    expect(await siapkanBerkasBukti(pdf)).toBe(pdf);
  });

  it('menolak JPEG yang gagal diproses, bukan mengirim berkas aslinya', async () => {
    // Lane unit tanpa DOM: `Image` tidak ada, sama seperti pemrosesan yang gagal.
    const jpeg = new File(['bukan gambar'], 'foto.jpg', { type: 'image/jpeg' });
    await expect(siapkanBerkasBukti(jpeg)).rejects.toThrow('tidak diunggah');
  });
});
