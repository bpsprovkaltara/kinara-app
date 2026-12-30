/**
 * Modul: HTTP adapter: content-disposition.ts
 * Tanggung jawab: Header Content-Disposition unduhan dengan nama ASCII dan nama UTF-8 (RFC 6266).
 */

/** Adapter HTTP: attachmentDisposition. */
export function attachmentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
