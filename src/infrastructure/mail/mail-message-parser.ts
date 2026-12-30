/**
 * Modul: Parser surel mentah (RFC 822) untuk Kotak Masuk.
 * Tanggung jawab: Mengubah sumber surel menjadi MailDetail, menyematkan gambar
 *   `cid:` kecil sebagai data URI, dan mengambil lampiran berdasarkan indeks.
 *   HTML yang dihasilkan masih mentah: sanitasi dilakukan di sisi tampilan.
 */

import PostalMime from 'postal-mime';
import type { Address, Attachment, Email } from 'postal-mime';
import type {
  MailAddress,
  MailAttachmentContent,
  MailAttachmentInfo,
  MailDetail,
} from '@/core/ports/MailboxGateway';

/** Batas gambar inline yang disematkan agar respons JSON tidak membengkak. */
export const MAX_INLINE_IMAGE_BYTES = 1024 * 1024;
export const MAX_INLINE_TOTAL_BYTES = 4 * 1024 * 1024;
const INLINE_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

function toAddress(value: Address | undefined): MailAddress | null {
  if (!value) return null;
  // Grup alamat (RFC 5322) diwakili anggota pertamanya.
  if (Array.isArray(value.group)) return toAddress(value.group[0]);
  return { name: value.name?.trim() || null, address: 'address' in value ? value.address?.trim() || null : null };
}

function toAddresses(values: Address[] | undefined): MailAddress[] {
  return (values ?? []).map(toAddress).filter((a): a is MailAddress => a !== null);
}

function contentBytes(attachment: Attachment): Uint8Array {
  const { content } = attachment;
  if (content instanceof ArrayBuffer) return new Uint8Array(content);
  if (typeof content === 'string') return new TextEncoder().encode(content);
  return new Uint8Array(content);
}

function normalizeCid(contentId: string | undefined): string | null {
  const value = contentId?.trim().replace(/^<|>$/g, '');
  return value ? value.toLowerCase() : null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function fallbackName(attachment: Attachment, index: number): string {
  const ext = attachment.mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin';
  return `lampiran-${index + 1}.${ext}`;
}

/** Nama berkas aman untuk header Content-Disposition (tanpa path atau karakter kontrol). */
export function safeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, '').trim();
  return cleaned.slice(0, 200) || 'lampiran';
}

/**
 * Menyematkan gambar inline yang dirujuk lewat `cid:` sebagai data URI.
 * Mengembalikan HTML baru dan indeks lampiran yang sudah disematkan.
 */
export function inlineCidImages(html: string, attachments: Attachment[]): { html: string; inlined: Set<number> } {
  const inlined = new Set<number>();
  let total = 0;
  let result = html;
  attachments.forEach((attachment, index) => {
    const cid = normalizeCid(attachment.contentId);
    if (!cid || !INLINE_IMAGE_TYPES.has(attachment.mimeType.toLowerCase())) return;
    const pattern = new RegExp(`cid:${escapeRegExp(cid)}(?=["'\\s)>])`, 'gi');
    if (!pattern.test(result)) return;
    const bytes = contentBytes(attachment);
    if (bytes.byteLength > MAX_INLINE_IMAGE_BYTES || total + bytes.byteLength > MAX_INLINE_TOTAL_BYTES) return;
    total += bytes.byteLength;
    const dataUri = `data:${attachment.mimeType.toLowerCase()};base64,${Buffer.from(bytes).toString('base64')}`;
    result = result.replace(new RegExp(pattern.source, 'gi'), dataUri);
    inlined.add(index);
  });
  return { html: result, inlined };
}

async function parse(source: Uint8Array | string): Promise<Email> {
  return PostalMime.parse(source, { attachmentEncoding: 'arraybuffer' });
}

/** Mengubah sumber surel menjadi detail untuk ditampilkan. */
export async function parseMailDetail(uid: number, source: Uint8Array | string): Promise<MailDetail> {
  const email = await parse(source);
  const attachments = email.attachments ?? [];
  const { html, inlined } = email.html ? inlineCidImages(email.html, attachments) : { html: null, inlined: new Set<number>() };
  const listed: MailAttachmentInfo[] = attachments.flatMap((attachment, index) =>
    inlined.has(index)
      ? []
      : [{
          index,
          filename: safeFilename(attachment.filename || fallbackName(attachment, index)),
          mimeType: attachment.mimeType || 'application/octet-stream',
          sizeBytes: contentBytes(attachment).byteLength,
        }],
  );
  return {
    uid,
    from: toAddress(email.from),
    to: toAddresses(email.to),
    cc: toAddresses(email.cc),
    subject: email.subject?.trim() || '(tanpa perihal)',
    date: email.date ? new Date(email.date).toISOString() : null,
    html,
    text: email.text ?? null,
    attachments: listed,
  };
}

/** Mengambil satu lampiran; `null` bila indeks tidak ada. */
export async function extractAttachment(source: Uint8Array | string, index: number): Promise<MailAttachmentContent | null> {
  const email = await parse(source);
  const attachment = email.attachments?.[index];
  if (!attachment) return null;
  return {
    filename: safeFilename(attachment.filename || fallbackName(attachment, index)),
    mimeType: attachment.mimeType || 'application/octet-stream',
    content: contentBytes(attachment),
  };
}
