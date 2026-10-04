# Produk — Kinara

<!-- impeccable:product-schema 1 -->

## Platform

web

## Pengguna

Pegawai ASN mencatat dan memantau pekerjaan; ketua tim merencanakan serta meninjau anggota; PPK dan Admin HR mengelola indikator, periode dan pegawai. Role ATASAN/AUDITOR serta unit scope mengikuti policy sumber. Klien Android mengonsumsi API bearer dari repository terpisah.

## Tujuan produk

Menghubungkan perencanaan kinerja dan aktivitas aktual dengan penugasan, review bukti serta laporan bulanan. Keberhasilan alur ditunjukkan oleh rencana dan aktivitas yang tertaut benar, penugasan yang terkontrol dan laporan yang konsisten.

## Konteks operasional

Hierarki periode → IKU/tim → RK Ketua → proyek → kegiatan/RK Anggota → aktivitas. Siklus penugasan mingguan/bulanan dapat dirilis dan dinilai lewat cron; bukti melewati pengajuan, review, verifikasi. Menara menjadi sumber direktori pegawai read-only; KIPAPP menjadi sumber impor tim matriks/proyek.

## Kemampuan dan batasan

Tampilan aktivitas tabel, kanban, Gantt dan kalender; laporan bulanan, bukti, push Android, dan audit Pegawai prototype. Redis mendukung read cache dengan BYPASS saat unavailable. Menara tanpa write-back; KIPAPP mendukung hasil PARTIAL. Domain soft delete dan transaksi atomik tidak boleh dilemahkan.

## Komitmen merek

Nama Kinara; bahasa dan istilah domain Indonesia. Karakter incumbent profesional, tenang dan padat untuk produktivitas pemerintahan. Nilai visual dan komponen berada di [DESIGN.md](DESIGN.md).

## Bukti tersedia

Fakta berasal dari [README.md](README.md), [AGENTS.md](AGENTS.md), route/use case `src/`, `prisma/schema.prisma`, migration dan test. Fixture demo ada di `prisma/seeds/demo-fixtures.ts`; audit rollout dibatasi ADR 0003. Metrik manfaat dan testimonial: diisi operator — belum ditetapkan.

## Prinsip produk

- Pertahankan istilah domain dan otorisasi pada alur yang sebenarnya.
- Jadikan status dan tindakan berikutnya dapat dipindai.
- Jaga konsistensi data dan kegagalan yang dapat ditelusuri.
- Jaga kontrak bersama web/mobile serta batas integrasi read-only.

## Aksesibilitas dan inklusi

Bahasa UI Indonesia; informasi status disertai teks, label kontrol jelas, fokus keyboard terlihat, tabel dapat menggulir dan reduced motion dihormati. Target visual WCAG 2.2 AA di DESIGN; belum menyatakan audit kepatuhan selesai.
