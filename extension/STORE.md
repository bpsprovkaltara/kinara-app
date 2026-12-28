# Bahan Chrome Web Store

Isian untuk dashboard Chrome Web Store. Ubah berkas ini bila izin, data yang dibaca, atau tujuan ekstensi berubah, dan samakan dengan halaman `/kebijakan-privasi`.

## Urutan penerbitan pertama

1. Lengkapi isian bertanda kurung siku di `/kebijakan-privasi`: tanggal berlaku, nama pengelola, masa simpan data, dan email kontak.
2. Rilis Kinara, supaya peninjau bisa membuka kebijakan privasi yang lengkap. Impor lewat ekstensi memang belum aktif di produksi sampai langkah 5.
3. Jalankan `bun run extension:package`, lalu unggah `extension/dist/kinara-kipapp-bridge-v0.2.0.zip` lewat [Developer Dashboard](https://chrome.google.com/webstore/devconsole) dengan isian di bawah. Pengajuan pertama tidak bisa lewat API.
4. Tunggu disetujui.
5. Di Coolify, isi `NEXT_PUBLIC_KIPAPP_EXTENSION_ID` dan `NEXT_PUBLIC_KIPAPP_EXTENSION_INSTALL_URL`, serta set `NEXT_PUBLIC_KIPAPP_MIN_EXTENSION_VERSION=0.2.0`. Tandai ketiganya tersedia saat build, dan biarkan **Build arguments** pada mode suntik otomatis karena `Dockerfile` tidak mendeklarasikannya.
6. Rilis ulang Kinara, pasang ekstensi dari toko, muat ulang tab KIPAPP, lalu coba satu impor.

## Store listing

| Isian | Nilai |
|---|---|
| Nama | Kinara KIPAPP Bridge (dari manifest) |
| Ringkasan | Dari `description` di manifest |
| Kategori | Workflow & Planning |
| Bahasa | Indonesia |
| Ikon | `extension/icon-128.png` |
| Tangkapan layar | `extension/store/impor-kipapp.png` (1280×800, data rekaan) |
| Situs | `https://kinara.kaltarastats.id` |

Deskripsi:

```text
Kinara KIPAPP Bridge membantu pegawai BPS mengimpor data kinerja dari KIPAPP ke Kinara tanpa mengetik ulang.

Cara kerja:
1. Buka KIPAPP dan login seperti biasa.
2. Buka Kinara di peramban yang sama.
3. Tekan tombol impor. Data tim, proyek, dan rencana kinerja masuk ke Kinara.

Impor bisa dilakukan Kepala, Bagian Umum, dan ketua tim. Ketua tim hanya bisa mengimpor timnya sendiri.

Ekstensi ini:
- tidak punya tampilan sendiri; semua tombol ada di Kinara;
- hanya membaca data di kipapp.bps.go.id dan tidak mengubah isinya;
- tidak membaca kata sandi, situs lain, atau riwayat penelusuran;
- menyimpan sesi KIPAPP hanya di memori peramban dan tidak mengirimnya ke Kinara.

Ekstensi ini hanya berguna bagi pegawai yang punya akun KIPAPP dan akun Kinara.
```

## Privacy

Formulir ini dibaca peninjau Google, jadi isiannya berbahasa Inggris.

Single purpose:

```text
Import employee performance data (teams, projects and work plans) from KIPAPP, the BPS-Statistics Indonesia performance system, into the Kinara web app at the user's request.
```

Permission justification:

| Izin | Isian |
|---|---|
| `storage` | `Keeps the user's KIPAPP session token in chrome.storage.session (memory only, cleared when the browser closes) so the service worker can still fetch KIPAPP data after it restarts.` |
| `webRequest` | `Read-only. KIPAPP authenticates its API with an X-Auth header instead of cookies. The extension reads that header from requests the KIPAPP page itself sends to https://kipapp.bps.go.id/api/*. It does not block or modify requests and does not observe any other site.` |
| Host `https://kipapp.bps.go.id/*` | `The only site the extension reads. It is needed to observe the X-Auth header and to send GET requests for the team, project and work plan data the user asks to import.` |

- Remote code: **No, I am not using remote code**.
- Data usage: centang **Personally identifiable information** (nama, NIP), **Authentication information** (token sesi KIPAPP), dan **Website content** (data tim, proyek, dan rencana kinerja). Jangan centang yang lain.
- Centang ketiga pernyataan kepatuhan. Kebenarannya dipertanggungjawabkan pemilik akun; dasarnya ada di `/kebijakan-privasi`.
- Privacy policy: `https://kinara.kaltarastats.id/kebijakan-privasi`.

## Distribution

- Visibility: **Unlisted**. Siapa pun yang punya tautannya bisa memasang, tetapi ekstensi tidak muncul di pencarian.
- Regions: Indonesia.

## Test instructions

```text
The extension has no UI of its own. It only answers messages from the Kinara web app (https://kinara.kaltarastats.id; the other allowed origins are for local development and the kinara.bps.go.id address), and both Kinara and KIPAPP require an account issued by BPS-Statistics Indonesia, so we cannot provide public test credentials.

Flow: sign in to https://kipapp.bps.go.id, open Kinara > Integrasi > KIPAPP in the same browser, then press the import button. The extension sends GET requests to KIPAPP and returns the result to the Kinara page.
```
