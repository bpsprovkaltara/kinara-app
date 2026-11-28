## Ringkasan

<!-- Apa yang berubah dan kenapa. Tautkan issue: Closes #<n> -->

## Verifikasi

<!-- Tier tertinggi yang dijalankan (cepat / unit / integrasi / coverage / e2e), command, dan hasilnya. -->

| Tier | Command | Hasil |
|---|---|---|
|  |  |  |

## Bukti negatif

<!-- Untuk perubahan gate, validasi, atau keamanan: run gagal yang ditautkan, di branch yang tidak di-merge. Tulis "tidak berlaku" bila bukan perubahan gate. -->

## Path bukti

<!-- Log, laporan, atau artefak yang bisa dibuka reviewer. -->

## Tidak diverifikasi

<!-- Apa yang sengaja tidak dijalankan atau tidak bisa dijalankan, dan alasannya. -->

## Checklist

- [ ] Perubahan hanya yang diminta; tidak ada secret di diff
- [ ] Skema berubah: migration direview dan `bun run db:generate` dijalankan
- [ ] Dokumentasi diperbarui bila kontrak atau perilaku berubah
