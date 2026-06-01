# AGENTS.md — Panduan untuk AI Agent

Repo **Kinara**. Baca `CLAUDE.md` untuk arsitektur dan perintah dev.

## Wajib sebelum selesai mengedit kode

1. Ikuti **`.cursor/rules/code-documentation.mdc`** — tambahkan komentar/JSDoc sesuai tingkat (singkat/sedang/panjang).
2. Bahasa komentar: **Indonesia**. Identifier: **Inggris**.
3. File baru di `src/` → header modul singkat atau JSDoc pada export utama.
4. Jangan komentari kode yang sudah jelas dari nama simbol.

## Rujukan

| Topik | File |
|-------|------|
| Dokumentasi kode | `docs/CODE_DOCUMENTATION.md` |
| Arsitektur | `docs/ARCHITECTURE.md` |
| Setup & testing | `GUIDE.md` |
| Konvensi harian | `CLAUDE.md` |

## Hook Cursor (proyek)

Setelah mengedit file di `src/`, hook `postToolUse` dapat mengingatkan untuk mengecek dokumentasi. Lihat `.cursor/hooks.json`.
