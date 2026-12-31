# Kinara

Bahasa domain kinerja pegawai BPS di Kinara. Istilah di sini adalah arti kata, bukan spec dan bukan langkah implementasi.

## Bahasa

**Aktivitas belum tertaut**:
Aktivitas milik seorang pegawai yang belum menunjuk RK Anggota.
_Avoid_: catatan menggantung, draft orphan

**Perlu tautan ulang**:
Aktivitas yang RK Anggotanya sudah diarsipkan.
_Avoid_: tautan putus, orphan

**Tertaut**:
Aktivitas yang menunjuk RK Anggota yang belum diarsipkan.

**RK aktif**:
RK Anggota yang belum diarsipkan. Status alur RK (draf sampai final) tidak membuatnya tidak aktif.
_Avoid_: RK hidup, RK final

**Tim aktif**:
Tim yang saklar lokalnya menyala. Tim nonaktif tetap ada; nonaktif bukan penghapusan.
_Avoid_: tim dihapus, tim non-KIPAPP

**Nama tim**:
Nama tim yang berasal dari matriks tim KIPAPP.
_Avoid_: nama proyek, label lokal

**Rekonsiliasi**:
Menautkan aktivitas belum tertaut, atau aktivitas yang perlu tautan ulang, ke RK Anggota yang belum diarsipkan.
_Avoid_: sinkron ulang, impor ulang

**Pelaksanaan**:
Satu aktivitas Kinara yang disampaikan ke KIPAPP. Boleh mencakup rentang tanggal.
_Avoid_: entri harian, baris triwulan

**Impor**:
Masuknya susunan tim, proyek, dan RK dari KIPAPP ke Kinara.
_Avoid_: sinkron, tarik

**Kirim**:
Saat pelaksanaan disampaikan ke KIPAPP. Identitas triwulan KIPAPP dihitung pada saat itu dan tidak disimpan di Kinara.
_Avoid_: impor, sinkron

**Belum dikirim**:
Pelaksanaan dari aktivitas selesai yang belum pernah disampaikan ke KIPAPP.

**Terkirim**:
Pelaksanaan yang seluruh rentang tanggalnya sudah disampaikan ke KIPAPP dan belum berubah sejak pengiriman terakhir.
_Avoid_: tersinkron

**Perlu kirim ulang**:
Pelaksanaan yang pernah dikirim ke KIPAPP, tetapi aktivitasnya berubah sesudah pengiriman atau baru sebagian rentang tanggalnya yang masuk.

**Usulan**:
Aktivitas bottom-up yang menunggu persetujuan ketua sebelum menjadi pekerjaan.
_Avoid_: catatan belum tertaut, rekonsiliasi

**Bukti dukung**:
Berkas atau tautan yang menunjukkan satu aktivitas dikerjakan, dan disetujui atau ditolak ketua tim. Foto adalah salah satu jenisnya.
_Avoid_: lampiran, bahan

**Akun masuk**:
Akun Google yang ditautkan pegawai di Accounts untuk masuk. Tidak menentukan ke mana bukti dukung disimpan.
_Avoid_: akun Google (tanpa keterangan)

**Akun Drive**:
Akun Google tempat berkas bukti dukung baru seorang pegawai disimpan. Boleh berbeda dari akun masuk; satu pegawai hanya punya satu pada satu waktu, dan satu akun tidak dipakai bersama pegawai aktif lain.
_Avoid_: akun Google (tanpa keterangan), Drive kantor
