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

**Kirim**:
Saat pelaksanaan disampaikan ke KIPAPP. Identitas triwulan KIPAPP dihitung pada saat itu dan tidak disimpan di Kinara.
_Avoid_: impor, sinkron

**Usulan**:
Aktivitas bottom-up yang menunggu persetujuan ketua sebelum menjadi pekerjaan.
_Avoid_: catatan belum tertaut, rekonsiliasi
