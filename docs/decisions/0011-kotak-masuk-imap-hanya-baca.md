# ADR 0011: Kotak Masuk membaca surel kantor lewat IMAP, hanya baca

Date: 2026-12-25
Status: Proposed

## Context

Pegawai ingin surel kerja penting dari kotak surat kantor (Zimbra BPS) terlihat langsung di Kinara. Kinara berjalan di WSL2 dan terhubung ke internet lewat Cloudflare Tunnel, yang hanya membawa HTTP(S): server tidak bisa menerima SMTP masuk di port 25. Surel kerja sudah ada di Zimbra, jadi yang dibutuhkan adalah membaca, bukan menerima atau menyimpan surel.

Opsi lain yang ditimbang: Cloudflare Email Routing dengan Email Worker yang meneruskan surel ke webhook Kinara (butuh alamat baru dan penerusan otomatis dari Zimbra ke luar bps.go.id), layanan inbound pihak ketiga seperti Postmark atau Resend (pihak luar membaca isi surel pemerintah), dan Gmail API (hanya berlaku bila surel ada di Gmail/Workspace).

## Decision

- Kinara membuka koneksi IMAP keluar (TLS langsung, port 993 bawaan) ke host dari konfigurasi server (`MAIL_IMAP_HOST`) memakai ImapFlow. Host tidak bisa diisi pegawai, sehingga Kinara tidak bisa diarahkan ke server lain. `MAIL_ALLOWED_DOMAIN` membatasi alamat yang boleh dihubungkan.
- Pegawai memasukkan alamat dan kata sandi surel. Kinara mencoba login lebih dulu; hanya bila diterima, kata sandi disimpan terenkripsi AES-256-GCM (`MAIL_CRED_ENC_KEY`, AAD `mail-inbox-password`) di `MailInboxConnection`. Kata sandi tidak pernah dikirim kembali ke klien. Satu koneksi aktif per pegawai (partial unique index).
- Isi surel tidak disimpan. Setiap permintaan membuka satu koneksi IMAP ke INBOX, membaca, lalu keluar. Daftar memakai SEARCH dan FETCH envelope; isi memakai `BODY.PEEK` lalu postal-mime, dan gambar `cid:` kecil disematkan sebagai data URI. Membuka surel menandainya terbaca (`\Seen`); tidak ada operasi lain yang mengubah kotak surat.
- HTML dari pengirim dianggap tidak tepercaya: dibersihkan DOMPurify di peramban, lalu ditampilkan dalam iframe `srcdoc` dengan sandbox tanpa `allow-scripts` dan `allow-same-origin`, serta CSP `default-src 'none'`. Gambar dari luar disembunyikan sampai pegawai menekan "Tampilkan gambar", agar pengirim tidak bisa melacak kapan surel dibuka. Lampiran selalu diunduh sebagai `application/octet-stream` dengan `nosniff`.
- Bila server menolak kata sandi tersimpan, koneksi ditandai `ERROR` dan UI meminta kata sandi terbaru; koneksi pulih sendiri bila server kembali menerimanya.
- Mengirim dan membalas surel tetap lewat webmail (`MAIL_WEBMAIL_URL`).
- Fitur mati sampai host dan kunci terisi dan valid.

## Consequences

- Tidak ada perubahan Cloudflare Tunnel, DNS, atau MX, dan surel tetap di server kantor.
- Kinara memegang kata sandi surel pegawai dalam bentuk terenkripsi. Bila kata sandi itu sama dengan kata sandi SSO BPS, kebocoran database beserta kuncinya berdampak lebih luas; ini perlu dikonfirmasi dengan admin sebelum produksi.
- Satu koneksi IMAP per permintaan lebih lambat dari koneksi yang dipertahankan, tetapi cukup untuk pemakaian baca sesekali dan tidak menyisakan sesi terbuka.
- Login gagal berulang lewat form koneksi dapat memicu penguncian akun di Zimbra; Kinara belum membatasi percobaan.
- Mengubah surel menjadi tugas Kinara belum dibangun.
