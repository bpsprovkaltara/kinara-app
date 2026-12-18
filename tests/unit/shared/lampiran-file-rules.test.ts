import { describe, expect, it } from 'bun:test';
import {
  classifyLampiran,
  getLampiranMaxBytes,
  inferJenisFromExtension,
  isAllowedLampiranExtension,
  LAMPIRAN_MAX_BYTES,
  lampiranHref,
  toGoogleDrivePreviewUrl,
} from '@/shared/utils/lampiran-file-rules';

describe('toGoogleDrivePreviewUrl', () => {
  it('mengubah URL /d/<id> dan ?id=<id> menjadi URL preview', () => {
    expect(toGoogleDrivePreviewUrl('https://drive.google.com/file/d/AbC_123-x/view?usp=sharing')).toBe('https://drive.google.com/file/d/AbC_123-x/preview');
    expect(toGoogleDrivePreviewUrl('https://drive.google.com/open?id=XYZ')).toBe('https://drive.google.com/file/d/XYZ/preview');
  });

  it('null untuk host lain, URL tanpa id, atau string bukan URL', () => {
    expect(toGoogleDrivePreviewUrl('https://example.com/file/d/abc')).toBeNull();
    expect(toGoogleDrivePreviewUrl('https://drive.google.com/drive/folders')).toBeNull();
    expect(toGoogleDrivePreviewUrl('bukan url')).toBeNull();
  });
});

describe('lampiranHref', () => {
  it('hanya meneruskan URL http/https; file diarahkan ke route unduh', () => {
    expect(lampiranHref({ url: 'https://example.com/a.pdf' })).toBe('https://example.com/a.pdf');
    expect(lampiranHref({ url: 'javascript:alert(1)' })).toBeNull();
    expect(lampiranHref({ url: '::bukan-url' })).toBeNull();
    expect(lampiranHref({ filePath: 'staged/p/1.pdf' })).toBe('/api/v1/uploads/staged/p/1.pdf');
    expect(lampiranHref({})).toBeNull();
  });
});

describe('classifyLampiran', () => {
  it('lampiran URL: gdrive, gambar via mime/jenis/ekstensi, selain itu other', () => {
    expect(classifyLampiran({ url: 'https://drive.google.com/file/d/abc/view' })).toBe('gdrive');
    expect(classifyLampiran({ url: 'https://cdn.example.com/x', mimeType: 'image/png' })).toBe('image');
    expect(classifyLampiran({ url: 'https://cdn.example.com/x', jenis: 'FOTO' })).toBe('image');
    expect(classifyLampiran({ url: 'https://cdn.example.com/foto.JPG' })).toBe('image');
    expect(classifyLampiran({ url: 'https://example.com/laporan.pdf' })).toBe('other');
  });

  it('lampiran file: mime lebih dulu, lalu ekstensi path/nama asli, lalu jenis', () => {
    expect(classifyLampiran({ filePath: 'a.bin', mimeType: 'image/webp' })).toBe('image');
    expect(classifyLampiran({ filePath: 'a.bin', mimeType: 'application/pdf' })).toBe('pdf');
    expect(classifyLampiran({ filePath: 'a.bin', mimeType: 'video/mp4' })).toBe('video');
    expect(classifyLampiran({ filePath: 'a.png', mimeType: 'application/octet-stream' })).toBe('image');
    expect(classifyLampiran({ filePath: 'tanpa-ekstensi', originalFileName: 'Laporan.PDF' })).toBe('pdf');
    expect(classifyLampiran({ filePath: 'klip.mov' })).toBe('video');
    expect(classifyLampiran({ filePath: 'x', jenis: 'FOTO' })).toBe('image');
    expect(classifyLampiran({ filePath: 'x', jenis: 'VIDEO' })).toBe('video');
    expect(classifyLampiran({ filePath: 'data.xlsx' })).toBe('other');
  });
});

describe('aturan ekstensi dan ukuran', () => {
  it('batas ukuran per kategori', () => {
    expect(getLampiranMaxBytes('PNG')).toBe(LAMPIRAN_MAX_BYTES.gambar);
    expect(getLampiranMaxBytes('mp4')).toBe(LAMPIRAN_MAX_BYTES.video);
    expect(getLampiranMaxBytes('docx')).toBe(LAMPIRAN_MAX_BYTES.dokumen);
    expect(getLampiranMaxBytes('zip')).toBe(LAMPIRAN_MAX_BYTES.default);
  });

  it('allowlist ekstensi (dengan atau tanpa titik) dan inferensi jenis', () => {
    expect(isAllowedLampiranExtension('.PDF')).toBe(true);
    expect(isAllowedLampiranExtension('webm')).toBe(true);
    expect(isAllowedLampiranExtension('exe')).toBe(false);
    expect(inferJenisFromExtension('.jpeg')).toBe('FOTO');
    expect(inferJenisFromExtension('MOV')).toBe('VIDEO');
    expect(inferJenisFromExtension('csv')).toBe('DOKUMEN');
  });
});
