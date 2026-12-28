# Kinara KIPAPP Bridge (Ekstensi Chromium MV3)

Ekstensi peramban *headless* untuk menjembatani Web Kinara dengan KIPAPP BPS.

## Batas Keamanan

- Tidak memiliki popup atau antarmuka sendiri; seluruh kendali berada di Web Kinara.
- Hanya meminta `host_permissions` ke domain KIPAPP (`https://kipapp.bps.go.id/*`) dan `externally_connectable` dari origin Web Kinara.
- Tidak menyentuh cookie/token Kinara dan tidak memanggil API Kinara.
- Tidak meminta atau menyimpan kata sandi SSO. API KIPAPP memakai header `X-Auth` (JWT, berlaku 24 jam), jadi ekstensi:
  - membaca header itu dari permintaan halaman KIPAPP sendiri (izin `webRequest`, hanya membaca);
  - menaruhnya di `chrome.storage.session` (izin `storage`): memori peramban, tidak ditulis ke disk, dan hilang saat peramban ditutup;
  - memakainya hanya untuk permintaan `GET` ke `https://kipapp.bps.go.id`. Web Kinara hanya menerima NIP dari token, tidak pernah tokennya.

## Cara Kerja Impor

1. Pengguna membuka KIPAPP dalam keadaan login. Tombol **Buka & Login KIPAPP** di Kinara membuka tabnya, memantau sesi, lalu menutup tab itu setelah akun cocok; bila halaman login memutus hubungan antar-tab, tab tetap terbuka dan pengguna kembali sendiri. Setelah ekstensi dipasang atau diperbarui, tab KIPAPP yang sudah terbuka harus dimuat ulang agar sesinya terbaca.
2. Web Kinara mencocokkan NIP di token dengan pegawai yang login (Identity Guard).
3. Untuk tahun terpilih, ekstensi mencari `periodeid` (`/tahun`), unit kerja definitif pegawai (`/pegawai/lokasi`), dan daftar tim (`/timkerja/light`).
4. Tiap scope diambil per tim: `/timkerja/matriks`, `/proyek`, `/rk/proyek`. Satu tim gagal berarti seluruh scope gagal.

**Kirim dimatikan di v0.2.0.** Endpoint dan format tulis pelaksanaan di adapter masih asumsi lama; aktifkan lagi `PUSH_PELAKSANAAN_SEGMENT` di `background.ts` setelah dicocokkan dengan KIPAPP asli.

## Pengemasan (Chrome Web Store Unlisted)

Jalankan dari akar repositori:

```bash
bun run extension:package
```

Hasil paket siap unggah tersedia di `extension/dist/kinara-kipapp-bridge-v0.2.0.zip`.

Urutan penerbitan pertama, teks isian, dan tangkapan layar ada di [STORE.md](STORE.md). Ekstensi hanya menerima Kinara dari origin di `externally_connectable`; bila domain Kinara berubah, ubah manifest dan `DEFAULT_ALLOWED_KINARA_ORIGINS` bersamaan.

Setelah ekstensi pertama terbit, terbitkan tiap versi baru di Chrome Web Store **sebelum** menaikkan `NEXT_PUBLIC_KIPAPP_MIN_EXTENSION_VERSION` atau men-deploy web yang mensyaratkannya. Izin baru membuat Chrome menonaktifkan ekstensi sampai pengguna menyetujuinya.

Untuk uji lokal, muat `extension/dist/unpacked` lewat `chrome://extensions` → *Load unpacked*, lalu isi ID-nya ke `NEXT_PUBLIC_KIPAPP_EXTENSION_ID`.
