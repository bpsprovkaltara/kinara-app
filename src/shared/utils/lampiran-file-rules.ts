/**
 * Modul: Util: lampiran-file-rules.ts
 * Tanggung jawab: Helper bersama lintas layer.
 */

const DOC_EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv'];
const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp'];
const VIDEO_EXT = ['mp4'];

export const LAMPIRAN_MAX_BYTES = {
  dokumen: 10 * 1024 * 1024,
  gambar: 5 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  default: 10 * 1024 * 1024,
} as const;

/** Util: getLampiranMaxBytes. */
export function getLampiranMaxBytes(ext: string): number {
  const e = ext.toLowerCase();
  if (IMAGE_EXT.includes(e)) return LAMPIRAN_MAX_BYTES.gambar;
  if (VIDEO_EXT.includes(e)) return LAMPIRAN_MAX_BYTES.video;
  if (DOC_EXT.includes(e)) return LAMPIRAN_MAX_BYTES.dokumen;
  return LAMPIRAN_MAX_BYTES.default;
}

/** Util: isAllowedLampiranExtension. */
export function isAllowedLampiranExtension(ext: string): boolean {
  const e = ext.toLowerCase().replace(/^\./, '');
  return [...DOC_EXT, ...IMAGE_EXT, ...VIDEO_EXT].includes(e);
}

/** Util: inferJenisFromExtension. */
export function inferJenisFromExtension(ext: string): 'DOKUMEN' | 'FOTO' | 'VIDEO' | 'LINK' {
  const e = ext.toLowerCase().replace(/^\./, '');
  if (IMAGE_EXT.includes(e)) return 'FOTO';
  if (VIDEO_EXT.includes(e)) return 'VIDEO';
  return 'DOKUMEN';
}
