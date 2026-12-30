/**
 * Struktur dokumen iframe surel. Perilaku sanitasi DOMPurify sendiri diuji di e2e
 * (Chromium sungguhan): happy-dom tidak menyediakan getter DOM yang dipakai DOMPurify,
 * sehingga hasil sanitasi di lane ini tidak mewakili peramban.
 */
import { describe, expect, it } from 'bun:test';
import { buildMailDocument } from '@/presentation/components/kotak-masuk/mail-html';

describe('buildMailDocument', () => {
  it('membungkus isi dengan CSP ketat tanpa skrip dan tanpa referrer', () => {
    const srcDoc = buildMailDocument('<p>Halo</p>', { allowRemoteImages: false })!.srcDoc;
    expect(srcDoc).toStartWith('<!doctype html>');
    expect(srcDoc).toContain(`content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"`);
    expect(srcDoc).not.toContain('script-src');
    expect(srcDoc).toContain('<meta name="referrer" content="no-referrer">');
    expect(srcDoc).toContain('Halo');
  });

  it('mengizinkan gambar luar di CSP hanya bila pegawai memilihnya', () => {
    expect(buildMailDocument('<p>x</p>', { allowRemoteImages: true })!.srcDoc).toContain('img-src data: https: http:;');
  });
});
