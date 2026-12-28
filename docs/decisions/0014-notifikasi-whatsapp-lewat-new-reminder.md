# ADR 0014: Notifikasi WhatsApp lewat new-reminder

Date: 2026-12-28
Status: Accepted

## Context

Kinara mengabari pegawai lewat lonceng di web dan push Android. Pegawai yang tidak memasang aplikasi Android baru tahu setelah membuka Kinara, dan aktivitas yang dikembalikan saat review tidak dikabarkan sama sekali. BPS Kaltara sudah punya gateway WhatsApp, `new-reminder`, yang juga dipakai Menara (kinara-app#177).

## Decision

- Tiga peristiwa dikirim ke WhatsApp: aktivitas dikembalikan untuk direvisi, penugasan baru, dan tenggat besok.
- WhatsApp hanya pengganti push. Pegawai yang punya token perangkat tidak menerimanya, kecuali untuk aktivitas dikembalikan, karena peristiwa itu tidak punya push. Pesan pemilik token ditahan 20 menit sebelum dilewati, sehingga pemilik token yang ternyata mati saat push berjalan beralih ke WhatsApp.
- Pesan dicatat di `whatsapp_messages` dalam transaksi peristiwanya. Panggilan HTTP terjadi sesudah transaksi, di latar, dan cron `/api/v1/cron/notifikasi/whatsapp` mengulang yang gagal: paling banyak 8 percobaan dalam sekitar dua jam. ID baris menjadi `idempotencyKey`, dan pesan tenggat memakai ID digest, sehingga pengulangan tidak mengirim dua kali.
- Satu penugasan massal memberi satu pesan per pegawai, berapa pun aktivitasnya.
- Teks pesan generik. Nama aktivitas, catatan revisi, nama, dan NIP tidak dikirim. Penerima dialamatkan dengan `menaraPegawaiId`; nomor telepon diurus new-reminder.
- Pesan yang tertunda lebih dari 24 jam (tenggat: 12 jam) dinyatakan kedaluwarsa.
- Hasil akhir diterima di `/api/webhook/new-reminder` dengan tanda tangan HMAC. `FAILED` setelah `SENT` tercatat gagal; `SENT` yang terlambat tidak menghapus kegagalan.
- Hanya kode alasan yang disimpan, karena teks galat dari luar bisa memuat nomor telepon.
- Daftar gagal ada di `/integrasi/whatsapp`, khusus Super Admin. Pesan yang diterima new-reminder tetapi tidak dikabari hasilnya dalam empat jam ikut tampil.
- Fitur mati bila salah satu dari `NEW_REMINDER_BASE_URL`, `NEW_REMINDER_API_KEY`, atau `NEW_REMINDER_WEBHOOK_SECRET` kosong. Selama mati tidak ada yang dicatat, jadi menyalakannya tidak mengirim kabar lama.

Pilihan yang ditolak: mengirim push dan WhatsApp sekaligus (berlebihan), dan mengirim langsung tanpa tabel (kegagalan tidak bisa ditelusuri dan kabar hilang saat new-reminder mati).

## Consequences

- Pegawai dengan token Android yang masih sah tetapi jarang membuka ponselnya tidak mendapat WhatsApp.
- Pegawai yang belum terhubung ke Menara tercatat gagal, bukan dilewati diam-diam.
- Aktivitas yang dibuat ketua satu per satu di RK anggota (Tambah Aktivitas) tidak dikabarkan, sama seperti push dan lonceng saat ini; delegasi massal dan keanggotaan RK dikabarkan.
- Usulan aktivitas yang ditolak, rilis siklus, dan keanggotaan RK dari impor KIPAPP tidak dikirim ke WhatsApp.
