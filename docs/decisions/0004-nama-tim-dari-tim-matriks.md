# ADR 0004: Nama tim berasal dari tim_matriks

Date: 2026-11-28
Status: Accepted

## Context

Issue #28. Impor KIPAPP scope `tim_matriks` dan scope `proyek` sama-sama dapat menulis `Tim.name` lewat satu upsert. Keduanya menimpa nama yang sudah ada bila payload membawa nama non-kosong yang berbeda. Tidak ada prioritas antar-scope, sehingga urutan impor menentukan nama yang tersisa.

`namatim` wajib pada `tim_matriks` dan opsional pada `proyek`. Nama yang diedit manual di Kinara hari ini juga dapat tertimpa impor berikutnya.

## Decision

Nama tim dimiliki scope `tim_matriks`.

- Scope `proyek` mengisi nama hanya saat tim baru dibuat dan belum punya nama.
- Sync `tim_matriks` berikutnya mengganti nama tim, termasuk nama yang diedit manual di Kinara.
- Payload tanpa nama tidak mengosongkan nama yang sudah ada.

## Consequences

Easier:

- Nama tim punya satu sumber. Impor proyek tidak lagi menimpa nama roster.
- Edit manual tidak menjadi sumber kedua yang harus direkonsiliasi.

Harder:

- Edit nama di Kinara bersifat sementara sampai sync `tim_matriks` berikutnya.
- Tim yang hanya pernah masuk lewat `proyek` memakai nama proyek sampai `tim_matriks` tiba.
