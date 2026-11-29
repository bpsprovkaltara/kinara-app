# ADR 0006: Tim.isActive adalah saklar lokal

Date: 2026-11-28
Status: Accepted

## Context

Issue #26 menunda arti `Tim.isActive`. Kolom ini bukan soft-delete. Impor KIPAPP mengisi `true` saat tim dibuat dan tidak mematikannya. Tim nonaktif hari ini tidak dibukakan siklus baru dan tidak lolos sebagian cek ketua untuk bahan, tetapi tetap bisa diubah namanya oleh impor.

## Decision

`Tim.isActive` adalah saklar lokal Kinara.

- Tim nonaktif tidak mendapat siklus baru.
- Tim nonaktif tidak lolos cek ketua untuk bahan.
- Impor KIPAPP tidak menghapus tim nonaktif, dan nama tim nonaktif tetap boleh diperbarui sesuai ADR 0004.
- Nonaktif bukan soft-delete. Riwayat dan baris tim tetap ada.
- Siklus yang sudah terbuka saat tim dinonaktifkan tetap ditutup sesuai jatuh tempo. Nonaktif hanya menghentikan pembukaan siklus baru.

## Consequences

Easier:

- Menonaktifkan tim tidak memutus impor dan tidak menyamar sebagai penghapusan.

Harder:

- Dua sumbu tetap hidup berdampingan: `isActive` dan `deletedAt`. Keduanya tidak boleh dipakai sebagai pengganti satu sama lain.
