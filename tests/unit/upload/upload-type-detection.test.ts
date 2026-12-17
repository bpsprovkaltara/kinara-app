/**
 * Deteksi tipe upload untuk format kontainer (ZIP Office, OLE, MP4, WebM):
 * magic byte saja tidak cukup, jadi MIME klaim hanya dipakai untuk memilih
 * subtipe dari kontainer yang terverifikasi — tidak pernah sebagai satu-satunya bukti.
 */
import { describe, expect, it } from 'bun:test';
import { detectUploadType, isUploadOwnedBy, resolveContainedUploadPath } from '@/infrastructure/uploads/upload-security';

const bytes = (...b: number[]) => Buffer.from([...b, ...Array(16).fill(0)]);
const ZIP = bytes(0x50, 0x4b, 0x03, 0x04);
const OLE = bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(8)]);
const WEBM = bytes(0x1a, 0x45, 0xdf, 0xa3);
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

describe('detectUploadType — kontainer', () => {
  it('PDF dan JPEG dari magic byte', () => {
    expect(detectUploadType(bytes(0x25, 0x50, 0x44, 0x46))).toEqual({ extension: '.pdf', mimeType: 'application/pdf' });
    expect(detectUploadType(bytes(0xff, 0xd8, 0xff))).toEqual({ extension: '.jpg', mimeType: 'image/jpeg' });
  });

  it('ZIP diterima sebagai DOCX/XLSX hanya bila MIME klaim Office', () => {
    expect(detectUploadType(ZIP, DOCX)).toEqual({ extension: '.docx', mimeType: DOCX });
    expect(detectUploadType(ZIP, XLSX)).toEqual({ extension: '.xlsx', mimeType: XLSX });
    expect(detectUploadType(ZIP, 'application/zip')).toBeNull();
    expect(detectUploadType(ZIP)).toBeNull();
    expect(detectUploadType(bytes(0x00), DOCX)).toBeNull();
  });

  it('OLE diterima sebagai DOC/XLS hanya dengan MIME yang sesuai', () => {
    expect(detectUploadType(OLE, 'application/msword')).toEqual({ extension: '.doc', mimeType: 'application/msword' });
    expect(detectUploadType(OLE, 'application/vnd.ms-excel')).toEqual({ extension: '.xls', mimeType: 'application/vnd.ms-excel' });
    expect(detectUploadType(OLE, 'application/vnd.ms-powerpoint')).toBeNull();
  });

  it('MP4 (box ftyp) dan WebM (EBML) hanya dengan MIME video yang sesuai', () => {
    expect(detectUploadType(MP4, 'video/mp4')).toEqual({ extension: '.mp4', mimeType: 'video/mp4' });
    expect(detectUploadType(MP4, 'video/webm')).toBeNull();
    expect(detectUploadType(WEBM, 'video/webm')).toEqual({ extension: '.webm', mimeType: 'video/webm' });
    expect(detectUploadType(WEBM, 'video/mp4')).toBeNull();
  });
});

describe('path upload', () => {
  it('menolak path kosong, null byte, dan backslash absolut', () => {
    expect(() => resolveContainedUploadPath('/srv/uploads', '')).toThrow('Invalid upload path');
    expect(() => resolveContainedUploadPath('/srv/uploads', 'a\0b')).toThrow('Invalid upload path');
    expect(() => resolveContainedUploadPath('/srv/uploads', '\\windows\\x')).toThrow('Invalid upload path');
  });

  it('kepemilikan staged memakai prefix pegawai yang disanitasi', () => {
    expect(isUploadOwnedBy('staged/p-1/abc.png', 'p-1')).toBe(true);
    expect(isUploadOwnedBy('staged/p-10/abc.png', 'p-1')).toBe(false);
    expect(isUploadOwnedBy('staged/a_b/abc.png', 'a/b')).toBe(true);
  });
});
