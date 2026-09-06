# Kontrak Arsitektur

Dokumen ini adalah kontrak, bukan penjelasan. Ia ditulis setelah migrasi
016 selesai; narasi arsitektur yang lebih panjang tetap di
`docs/ARCHITECTURE.md`.

Pasangannya: **dokumen ini untuk manusia, `eslint.config.mjs` untuk mesin.**
Kalau keduanya berbeda, konfigurasi ESLint yang benar — dokumen yang harus
diperbaiki. Aturan yang hanya tertulis di sini dan tidak ditegakkan lint akan
dilanggar, dan itulah sebabnya kontrak ini lahir.

## Bentuk folder

```
src/
  core/                  aturan domain murni. Tak boleh tahu Next, Prisma, React.
    entities/            tipe domain (private constructor + toJSON)
    use-cases/           orkestrasi domain yang butuh repository
    services/            fungsi murni tanpa I/O
    repositories/        antarmuka saja, tanpa implementasi
    ports/               antarmuka ke dunia luar (notifier, direktori Menara)
    errors/
  application/           orkestrasi
    composition/<fitur>.ts  satu-satunya tempat infrastruktur dirakit
    policies/ services/  (termasuk cached-data-service.ts, 'use cache')
  infrastructure/        pelaksana: database, auth, cache, Menara, notifikasi, uploads
  interface-adapters/
    http/                api-response, unwrap, map-error-to-http, with-error-mapping
  presentation/
    components/<fitur>/  komponen dipakai >=2 route, dikelompokkan per fitur
    components/ui/       komponen design system (dikecualikan max-lines)
    hooks/ providers/
  shared/                constants, lib, utils, validations (skema Zod)
  shared-kernel/         result.ts, error-code.ts — nol dependensi pustaka
  app/                   (auth)/, (dashboard)/, api/v1/ — page, layout,
                         loading, error + komponen 1-pemakai
```

**Pengecualian khas kinara vs rencana awal 016:** lapisan `core/` dibiarkan
datar — `core/use-cases/` dan `presentation/components/` memang sudah
dikelompokkan per fitur, sedangkan `core/repositories/` berisi file sedikit
yang bernama jelas. Subfolder dipakai begitu daftar file di satu folder tak
lagi bisa dipindai sekali lihat; sampai saat itu, datar lebih mudah dibaca.
(Tahap 1 spec dinilai NIH saat eksekusi; keputusan tercatat di plans/016.)

`core/services/` vs `core/use-cases/`: kalau fungsinya murni — tanpa
repository, tanpa I/O — ia **service**, dan UI boleh mengimpornya supaya
klien menegakkan aturan yang sama dengan server. Begitu ia butuh repository,
ia **use case**, dan hanya boleh dirakit di `application/composition/`.

## Arah dependensi

```
app/ ─────────► application/composition ─────────► core/
presentation/ ─┘                    │
                                    └──► infrastructure/ ──► core/
```

- `core/` tidak mengimpor apa pun kecuali `shared-kernel/` dan `shared/utils`.
- `app/` dan `presentation/` mencapai domain **hanya** lewat
  `application/composition/`. Impor tipe (DTO, view) boleh menyeberang.
- `infrastructure/` mengimplementasikan antarmuka milik `core/`, tak pernah
  sebaliknya. Baris Prisma tidak keluar dari lapisan ini; client digenerate
  ke `src/infrastructure/database/prisma/generated/` dengan barrel
  kompatibilitas `generated-client.ts`.

## Entry point — empat peran

| Kebutuhan | Bentuk |
|---|---|
| Baca untuk halaman web | Server Component memanggil use case langsung lewat composition + `unwrap()`. **Bukan** `fetch` ke route handler sendiri: saat build tak ada server yang mendengarkan, dan saat runtime itu satu perjalanan HTTP sia-sia. Paritas otorisasi dengan route: policy yang sama diterapkan ulang di server. |
| Mutasi dari klien web | Route handler `/api/v1/**` (Route V2) lewat React Query mutation, lalu `router.refresh()`. Kinara tidak memakai Server Action untuk mutasi — kontrak route adalah sumber kebenaran yang sudah teruji test API. |
| Konsumen di luar aplikasi web | Route handler `/api/v1/**` adalah **kontrak first-class untuk `kinara-mobile`** — kontrak response `{success,data}`/`{error,code}` dijaga test API, tidak boleh berubah diam-diam. Route tidak dihapus saat halaman web berhenti memakainya. |
| Kebutuhan klien sejati | React Query — polling notifikasi, optimistic update, infinite scroll, autocomplete yang bergantung input, query pendukung dialog. **Bukan** data awal halaman. |

Halaman yang mengambil data awal lewat `useQuery` dari klien sudah tidak ada;
pagar `page.tsx`/`layout.tsx` menolak `@tanstack/react-query` dan `swr`.

## Pagar yang ditegakkan

`eslint.config.mjs`, semuanya level `error`:

| Lingkup | Dilarang |
|---|---|
| `src/core/**` | `generated`, `infrastructure`, `application`, `presentation`, `interface-adapters`; `next`, `next-auth`, `@prisma/client`, `react`, `react-dom` |
| `src/app/**` | `infrastructure/database`, `generated`; `@/core/use-cases/**` sebagai nilai (tipe boleh) |
| `src/presentation/**` | `infrastructure`, `generated`; `@/core/use-cases/**` sebagai nilai (tipe boleh) |
| `**/actions.ts` | `infrastructure/database`, `generated` |
| `page.tsx`, `layout.tsx` | `@tanstack/react-query`, `swr` |
| `src/**` | file >600 baris (kecuali `presentation/components/ui/**` dan `generated/**`) |

Setiap aturan di atas harus bisa dijelaskan dalam satu kalimat kepada orang
yang baru masuk repo ini — alasannya ada di pesan error masing-masing aturan.
**Aturan yang tak bisa dijelaskan harus dicabut, bukan diwariskan.**

## Daftar pengecualian

`eslint.legacy-allowlist.mjs` memuat pelanggaran yang sudah ada sebelum pagar
dinyalakan, masing-masing dengan batas atas `MAX`. Memuat konfigurasi akan
gagal — sebelum satu file pun dilint — kalau jumlah entri melewati `MAX`.

Artinya menambah pengecualian bukan hal yang bisa dilakukan diam-diam: ia
menuntut menaikkan `MAX` di diff yang sama, dan itu terlihat saat review.
**Setiap PR pembersihan wajib menurunkan `MAX`.**

Path route App Router mengandung `(group)` dan `[param]` yang bagi minimatch
adalah sintaks glob — karena itu setiap entri dilewatkan `escapeGlob()`. Tanpa
itu, pengecualiannya diam tak berlaku.

Keadaan kini (setelah 016): `LAYER_MAX = 0`, `CLIENT_FETCH_MAX = 0`,
`SIZE_MAX = 3` — tersisa `kipapp-import-service.ts`,
`bulk-delegasi-kegiatan-sheet.tsx`, `task-gantt-view.tsx` menunggu PR
pemecahan file.

## Verifikasi

```bash
pnpm lint          # pagar lapisan, max-lines, batas allowlist
pnpm type-check    # verifikasi utama untuk perubahan yang memindahkan file
pnpm test          # unit + integration (integration butuh kinara_test)
pnpm build
```
