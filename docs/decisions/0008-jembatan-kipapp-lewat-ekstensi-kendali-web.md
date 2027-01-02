# ADR 0008: Jembatan KIPAPP lewat ekstensi peramban yang dikendalikan web

Date: 2026-12-21
Status: Accepted; aturan identitas triwulan yang tidak disimpan digantikan [ADR 0015](0015-sinkron-skp-milik-sendiri.md), dan syarat Kirim digantikan [ADR 0016](0016-kirim-pelaksanaan-tanpa-ketua.md)

## Context

KIPAPP BPS tidak menyediakan API server-ke-server maupun kredensial mesin bagi aplikasi satker, sementara peramban memblokir panggilan langsung dari Web Kinara ke KIPAPP karena kebijakan CORS dan cookie sesi SSO lintas domain. Rencana awal membuat `KipappHttpClient` di server tidak dapat dijalankan tanpa menyimpan kredensial SSO pegawai di server, yang ditolak karena risiko keamanan dan kerapuhan sesi.

Di sisi lain, seluruh pegawai perlu melakukan **Kirim** pelaksanaan ke KIPAPP, serta PPK, Admin HR, dan Ketua Tim perlu melakukan **Impor** dari KIPAPP. Banyak pengguna bukan orang teknis, sehingga pemasangan manual (*load unpacked*) dan pengoperasian lewat popup ekstensi berisiko menyulitkan pemakaian harian.

## Decision

Pertukaran data antara Kinara dan KIPAPP dijalankan melalui ekstensi peramban Chromium (*headless bridge*) yang dikendalikan penuh dari antarmuka Web Kinara.

- Kode ekstensi dan kontrak pesan dikelola di repositori ini pada folder `extension/` (terpisah dari `src/`), dengan seluruh URL serta pemetaan payload KIPAPP diisolasi dalam satu modul adapter berbasis fixture rekaman nyata.
- Ekstensi didistribusikan secara *Unlisted* melalui Chrome Web Store agar pemasangan cukup satu klik dari Web Kinara dan pembaruan versi berjalan otomatis. Pada peramban non-Chromium atau perangkat mobile, alur pasang ekstensi disembunyikan dan diganti arahan memakai Chrome/Edge di komputer.
- Seluruh tombol aksi, indikator keterhubungan, progres, dan galat berada kontekstual di Web Kinara (`/task` untuk **Kirim** pegawai, `/tim` atau `/proyek` untuk **Impor** Ketua Tim, dan halaman integrasi khusus untuk PPK/Admin HR beserta unggah JSON manual).
- Ekstensi hanya berbicara ke domain KIPAPP memakai sesi SSO peramban; ekstensi tidak memegang token atau cookie Kinara dan tidak memanggil API Kinara. Seluruh panggilan ke `/api/v1/...` dilakukan oleh Web Kinara setelah pengecekan versi minimum ekstensi (`minExtensionVersion`).
- Sebelum **Kirim** maupun **Impor**, identitas akun aktif di sesi KIPAPP wajib cocok dengan `nip`, `nipBps`, atau `kipappPegawaiId` pegawai yang sedang login di Kinara (*Identity Guard*).
- Wewenang **Impor** diperluas dari semula hanya `PPK` dan `ADMIN_HR` agar mencakup Ketua Tim aktif (`AnggotaTim.isKetua = true`), dengan pembatasan ketat di backend bahwa Ketua Tim hanya boleh mengimpor `tim_matriks`, `proyek`, dan `rk_proyek` untuk `timkerjaid` tim yang aktif ia ketuai. Tombol utama menjalankan ketiga scope berurutan otomatis dalam satu klik.
- Aktivitas yang layak di-**Kirim** adalah milik pegawai sendiri, berstatus `DONE`, bertanggal valid (`startDate` kosong memakai satu hari dari `dueDate`/`completedAt`), dan tertaut ke RK aktif ber-`kipappRkId`. Bukti dukung diambil dari lampiran `APPROVED` dengan mengutamakan `url` eksternal dan fallback ke URL berkas/aktivitas di Web Kinara.
- Pemotongan lintas triwulan terjadi di batas kalender saat **Kirim** tanpa menyimpan identitas triwulan KIPAPP. Jejak pengiriman dicatat per segmen tanggal kalender (`aktivitasId`, `segmentStart`, `segmentEnd`, `externalId`, `sentAt`) untuk mencegah duplikasi pada *retry* parsial maupun kirim ulang setelah revisi.

### Pembaruan 2026-12-27: sesi KIPAPP dibaca dari header `X-Auth`

Pengujian dengan KIPAPP asli menunjukkan API-nya menolak cookie sesi (HTTP 401) dan mewajibkan JWT pada header `X-Auth`. Ekstensi v0.2.0 karena itu meminta izin `webRequest` dan `storage`: header dibaca dari permintaan halaman KIPAPP, disimpan hanya di `chrome.storage.session`, dan dikirim kembali hanya ke domain KIPAPP. Token tidak pernah diteruskan ke Web Kinara; Identity Guard hanya menerima NIP di dalamnya. Membaca token dari `localStorage` KIPAPP ditolak karena isinya tersandi dan menuntut skrip di dalam halaman.

## Consequences

Easier:

- Pegawai cukup memasang ekstensi satu kali lewat satu klik dan selanjutnya bekerja penuh dari tombol di Web Kinara tanpa menyentuh popup ekstensi atau berbagi kredensial SSO ke server.
- Ketua Tim dapat memperbarui susunan proyek dan RK timnya sendiri tanpa menunggu PPK atau Admin HR, sementara batas tim tetap dijaga di server.
- Pengiriman lintas triwulan yang terputus di tengah jalan dapat diulang tanpa menggandakan segmen yang sudah masuk ke KIPAPP.

Harder:

- Perubahan tidak terduga pada endpoint internal KIPAPP tetap menuntut pembaruan adapter ekstensi dan publikasi versi baru ke Chrome Web Store, meskipun pembaruan ke pengguna berjalan otomatis.
- Pengguna di perangkat mobile atau peramban non-Chromium tidak dapat menjalankan **Kirim** atau **Impor** otomatis dari perangkat tersebut.
