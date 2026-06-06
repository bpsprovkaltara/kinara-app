/**
 * Modul: Util: lampiran-file-rules.ts
 * Tanggung jawab: Helper bersama lintas layer.
 */

const DOC_EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv'];
const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp'];
const VIDEO_EXT = ['mp4', 'webm', 'mov'];

export type LampiranPreviewType = 'image' | 'pdf' | 'video' | 'gdrive' | 'other';

/** Subset field lampiran yang diperlukan untuk klasifikasi dan resolusi URL. */
export interface LampiranFileInfo {
  jenis?: string;
  url?: string | null;
  filePath?: string | null;
  originalFileName?: string | null;
  mimeType?: string | null;
}

/**
 * Ekstrak Google Drive file ID dari berbagai format share link.
 * Format yang didukung:
 *   - https://drive.google.com/file/d/FILE_ID/view?usp=sharing
 *   - https://drive.google.com/file/d/FILE_ID/preview
 *   - https://drive.google.com/open?id=FILE_ID
 */
function extractGoogleDriveFileId(url: string): string | null {
  try {
    const u = new URL(url);
    if (!u.hostname.endsWith('drive.google.com')) return null;
    const match = u.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match) return match[1];
    const id = u.searchParams.get('id');
    return id ?? null;
  } catch {
    return null;
  }
}

/**
 * Konversi Google Drive share link ke URL embed preview.
 * Mengembalikan null jika bukan URL Google Drive yang dikenali.
 */
export function toGoogleDrivePreviewUrl(url: string): string | null {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return null;
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

/**
 * Kembalikan URL untuk mengakses lampiran, atau null jika tidak ada.
 * URL eksternal divalidasi skemanya — javascript:/data:/vbscript: dibuang
 * sebagai defense-in-depth meskipun server-side validation sudah mencegahnya.
 */
export function lampiranHref(l: LampiranFileInfo): string | null {
  if (l.url) {
    try {
      const { protocol } = new URL(l.url);
      if (protocol !== 'http:' && protocol !== 'https:') return null;
    } catch {
      return null;
    }
    return l.url;
  }
  if (l.filePath) return `/api/v1/uploads/${l.filePath}`;
  return null;
}

function extFromString(name: string | null | undefined): string {
  if (!name) return '';
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/**
 * Klasifikasikan lampiran agar UI tahu cara merender preview.
 * Prioritas: mimeType → ekstensi file → field jenis.
 * URL eksternal selalu dikembalikan sebagai 'other' (iframe lintas-origin sering diblokir).
 */
export function classifyLampiran(l: LampiranFileInfo): LampiranPreviewType {
  // URL eksternal: Google Drive (embed /preview), gambar publik (<img>), lainnya (link)
  if (l.url && !l.filePath) {
    if (extractGoogleDriveFileId(l.url)) return 'gdrive';
    if (l.mimeType?.startsWith('image/')) return 'image';
    if (l.jenis === 'FOTO') return 'image';
    // Deteksi gambar dari ekstensi path URL (mis. https://example.com/foto.jpg)
    try {
      const urlExt = extFromString(new URL(l.url).pathname);
      if (IMAGE_EXT.includes(urlExt)) return 'image';
    } catch { /* URL tidak valid, abaikan */ }
    return 'other';
  }

  // File internal: periksa mimeType dulu
  if (l.mimeType) {
    if (l.mimeType.startsWith('image/')) return 'image';
    if (l.mimeType === 'application/pdf') return 'pdf';
    if (l.mimeType.startsWith('video/')) return 'video';
  }

  // Fallback ke ekstensi
  const ext = extFromString(l.filePath) || extFromString(l.originalFileName);
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (ext === 'pdf') return 'pdf';
  if (VIDEO_EXT.includes(ext)) return 'video';

  // Fallback ke field jenis
  if (l.jenis === 'FOTO') return 'image';
  if (l.jenis === 'VIDEO') return 'video';

  return 'other';
}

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
