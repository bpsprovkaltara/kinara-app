# Panduan Dokumentasi Kode

Dokumen ini melengkapi rule Cursor `.cursor/rules/code-documentation.mdc` dan bagian **Cara kerja** di [AGENTS.md](../AGENTS.md).

## Tujuan

Membantu pengembang dan agent menulis komentar yang **berguna** — menjelaskan konteks, batasan, dan keputusan — tanpa mengomentari kode yang sudah jelas dari nama dan struktur.

## Tingkat dokumentasi

### 1. Komentar singkat (inline)

Pakai untuk:

- Workaround library/framework
- Alasan `eslint-disable` atau cast
- Urutan operasi yang harus dipertahankan

### 2. JSDoc sedang

Pakai untuk fungsi/hook **yang diekspor** di `src/shared`, `src/infrastructure`, `src/presentation/hooks`:

- Satu kalimat tujuan
- `@param` / `@returns` bila parameter tidak jelas dari tipe/nama
- `@throws` atau `@example` hanya jika membantu

### 3. Blok panjang

Pakai untuk:

- Use case dengan banyak aturan bisnis
- Route API dengan otorisasi hierarki
- Alur auth, upload file, integrasi eksternal

## Contoh per layer

| Layer | Contoh topik yang wajib dijelaskan |
|-------|-------------------------------------|
| `core/use-cases` | Siapa boleh, status workflow, soft delete |
| `infrastructure/auth` | JWT, cookie, secret, proxy/auth boundary vs Server Component |
| `app/api/v1` | Filter query, pagination, error HTTP |
| `presentation` | Debounce, optimistic UI, empty state |
| `shared/validations` | Field opsional, transform Zod |

## Yang dihindari

- Komentar yang menyalin nama variabel/fungsi
- Komentar usang setelah refactor (hapus atau perbarui)
- Dokumentasi panjang untuk getter/setter trivial

## Skrip batch (repo)

Untuk menambahkan header/JSDoc awal ke banyak file sekaligus:

```bash
pnpm run docs:annotate
pnpm run docs:annotate:exports
```

Skrip hanya menambah dokumentasi pada file/export yang **belum** punya blok `/**`. Setelah generate, perhalus komentar pada logika bisnis yang rumit secara manual atau via AI.

## Otomatisasi untuk AI (Cursor)

- **Rule**: `.cursor/rules/code-documentation.mdc` (`alwaysApply: true`)
- **Hook**: `.cursor/hooks.json` → `postToolUse` mengingatkan agent setelah edit file di `src/`

Agent lain (Claude Code, dll.) dapat mengikuti [AGENTS.md](../AGENTS.md).

Generator melakukan perubahan source secara massal; pembaruan dokumentasi saja tidak menjalankannya. Review output generator seperti perubahan kode. Rule dan hook Cursor di atas adalah konfigurasi repository, bukan klaim hook tersedia/aktif pada semua harness. Baca script dan runtime sebelum mengandalkannya.
