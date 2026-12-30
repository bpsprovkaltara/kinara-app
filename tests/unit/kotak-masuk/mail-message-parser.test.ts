import { describe, expect, it } from 'bun:test';
import {
  extractAttachment,
  inlineCidImages,
  MAX_INLINE_IMAGE_BYTES,
  parseMailDetail,
  safeFilename,
} from '@/infrastructure/mail/mail-message-parser';

const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function mime(parts: string[], from = '"Subbag Umum" <umum@contoh.bps.go.id>'): string {
  const head = [
    `From: ${from}`,
    'To: Pegawai Demo <pegawai@contoh.bps.go.id>, "Tim" <tim@contoh.bps.go.id>',
    'Cc: Ketua <ketua@contoh.bps.go.id>',
    'Subject: =?UTF-8?B?VW5kYW5nYW4gUmFwYXQ=?=',
    'Date: Fri, 25 Dec 2026 09:14:00 +0800',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="b1"',
  ].join('\r\n');
  const body = parts.map((p) => `--b1\r\n${p}\r\n`).join('');
  return `${head}\r\n\r\n${body}--b1--\r\n`;
}

const html = 'Content-Type: text/html; charset=utf-8\r\n\r\n<p>Halo <img src="cid:logo@x"> <img src="https://tracker.test/p.gif"></p>';
const inlineImage = `Content-Type: image/png\r\nContent-ID: <logo@x>\r\nContent-Disposition: inline\r\nContent-Transfer-Encoding: base64\r\n\r\n${PNG_B64}`;
const pdf = 'Content-Type: application/pdf; name="Undangan Rapat.pdf"\r\nContent-Disposition: attachment; filename="Undangan Rapat.pdf"\r\nContent-Transfer-Encoding: base64\r\n\r\nJVBERi0xLjQK';

describe('parseMailDetail', () => {
  it('mengurai kepala surel, menyematkan gambar cid:, dan mendaftar lampiran nyata saja', async () => {
    const detail = await parseMailDetail(7, mime([html, inlineImage, pdf]));
    expect(detail.uid).toBe(7);
    expect(detail.subject).toBe('Undangan Rapat');
    expect(detail.from).toEqual({ name: 'Subbag Umum', address: 'umum@contoh.bps.go.id' });
    expect(detail.to.map((a) => a.address)).toEqual(['pegawai@contoh.bps.go.id', 'tim@contoh.bps.go.id']);
    expect(detail.cc).toEqual([{ name: 'Ketua', address: 'ketua@contoh.bps.go.id' }]);
    expect(detail.date).toBe('2026-12-25T01:14:00.000Z');
    expect(detail.html).toContain('src="data:image/png;base64,');
    expect(detail.html).not.toContain('cid:logo@x');
    // Gambar luar tidak diubah di sini; tampilan yang menyembunyikannya.
    expect(detail.html).toContain('https://tracker.test/p.gif');
    expect(detail.attachments).toEqual([{ index: 1, filename: 'Undangan Rapat.pdf', mimeType: 'application/pdf', sizeBytes: 9 }]);
  });

  it('surel teks polos tanpa perihal tetap terbaca', async () => {
    const raw = 'From: a@x.id\r\nTo: b@x.id\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nIsi saja';
    const detail = await parseMailDetail(1, raw);
    expect(detail).toMatchObject({ subject: '(tanpa perihal)', html: null, date: null, cc: [], attachments: [] });
    expect(detail.text?.trim()).toBe('Isi saja');
    expect(detail.from).toEqual({ name: null, address: 'a@x.id' });
  });

  it('grup alamat diwakili anggota pertama dan lampiran tanpa nama diberi nama cadangan', async () => {
    const raw = mime(
      ['Content-Type: text/plain\r\n\r\nhai', 'Content-Type: application/zip\r\nContent-Disposition: attachment\r\nContent-Transfer-Encoding: base64\r\n\r\nUEsDBA=='],
      'Tim Demo: anggota@contoh.bps.go.id;',
    );
    const detail = await parseMailDetail(3, raw);
    expect(detail.from?.address).toBe('anggota@contoh.bps.go.id');
    expect(detail.attachments[0]).toMatchObject({ index: 0, filename: 'lampiran-1.zip', mimeType: 'application/zip' });
  });
});

describe('inlineCidImages', () => {
  const att = (contentId: string, bytes: number, mimeType = 'image/png') => ({
    filename: null, mimeType, disposition: 'inline' as const, contentId, content: new ArrayBuffer(bytes),
  });

  it('hanya menyematkan gambar yang dirujuk dan tidak melebihi batas', () => {
    const big = att('<besar>', MAX_INLINE_IMAGE_BYTES + 1);
    const notImage = att('<dok>', 10, 'application/pdf');
    const unused = att('<tak-dipakai>', 10);
    const used = att('<kecil>', 10);
    const { html, inlined } = inlineCidImages(
      '<img src="cid:besar"><img src="cid:dok"><img src=\'cid:KECIL\'>',
      [big, notImage, unused, used] as never,
    );
    expect([...inlined]).toEqual([3]);
    expect(html).toContain('cid:besar');
    expect(html).toContain('cid:dok');
    expect(html).toContain("src='data:image/png;base64,");
  });
});

describe('extractAttachment dan safeFilename', () => {
  it('mengambil lampiran berdasarkan indeks; indeks lain null', async () => {
    const raw = mime([html, inlineImage, pdf]);
    const file = await extractAttachment(raw, 1);
    expect(file?.filename).toBe('Undangan Rapat.pdf');
    expect(new TextDecoder().decode(file!.content)).toBe('%PDF-1.4\n');
    expect(await extractAttachment(raw, 9)).toBeNull();
  });

  it('membuang path dan karakter kontrol dari nama berkas', () => {
    expect(safeFilename('../../etc/passwd')).toBe('passwd');
    expect(safeFilename('C:\\Users\\x\\"laporan".pdf')).toBe('laporan.pdf');
    expect(safeFilename('a\u0000b\r\n.txt')).toBe('ab.txt');
    expect(safeFilename('   ')).toBe('lampiran');
    expect(safeFilename('x'.repeat(300))).toHaveLength(200);
  });
});
