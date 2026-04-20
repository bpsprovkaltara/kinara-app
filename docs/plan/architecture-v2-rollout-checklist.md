# Architecture V2 Rollout Checklist

Checklist ini dipakai untuk memastikan rollout incremental V2 selesai, aman, dan terdokumentasi.

## Status Tahapan

- [x] Task 1 - Typed error taxonomy + HTTP mapper
- [x] Task 2 - Composition root untuk domain pilot (`iku`, `tim`)
- [x] Task 3 - Thin adapter + wrapper centralized error mapping pada route pilot
- [x] Task 4 - Migrasi authorization RK/Task ke application policies
- [x] Task 5 - Standardisasi kontrak hasil use case pilot dengan `Result`
- [x] Task 6 - Penataan `shared` ke shared-kernel minimal (primitif `Result` + deprecation compatibility)
- [x] Task 7 - Update dokumentasi arsitektur + panduan implementasi

## Quality Gates

- [x] Unit test mapper HTTP error pass
- [x] Unit test policy access pass
- [x] Integration architecture test route pilot pass
- [x] Lint untuk file yang diubah tidak menunjukkan error
- [ ] Full `npm run type-check` pass (masih ada isu existing di `src/app/(dashboard)/task/page.tsx`)
- [ ] Full `npm test` pass di environment lokal (memerlukan akses DB test)

## KPI Verifikasi

- [x] 0 route pilot instantiate repository/use case langsung
- [x] 100% route pilot (`iku`, `tim`) pakai centralized error mapping
- [x] 100% authz RK/Task detail route pakai application policy
- [ ] 100% suite CI hijau (bergantung pada DB test + perbaikan type error existing)

## Next Phase

- Rollout pattern yang sama ke domain lain (`rk-ketua`, `proyek`, `pegawai`, dst.)
- Hapus compatibility branch (`success/error`) di use case pilot setelah seluruh consumer migrasi ke `Result`.
- Migrasi bertahap `src/core` ke boundary final `src/domain` + `src/application`.
