# CaKEP — Sistem Manajemen Kinerja ASN

**CaKEP** (Catatan Kinerja Elektronik Pegawai) adalah aplikasi web untuk mengelola Sasaran Kinerja Pegawai (SKP) Aparatur Sipil Negara. Dibangun dengan **Clean Architecture**, **Next.js 15**, **Prisma 6**, dan **PostgreSQL 16**.

## Fitur utama

- Hierarki kinerja: IKU → RK Ketua → Proyek → RK Anggota → IKI Anggota → Task Item
- Manajemen tim (ketua, anggota, many-to-many)
- Multi-view task: tabel, Kanban, Gantt, kalender
- Role-based access (PPK, Admin HR, Atasan, Pegawai, Auditor)
- Audit trail dan soft delete

## Tech stack

| Layer | Teknologi |
|-------|-----------|
| Framework | Next.js 15 (App Router) + React 19 |
| Bahasa | TypeScript 5.x |
| Database | PostgreSQL 16 + Prisma 6 |
| Auth | NextAuth v5 (JWT, Credentials) |
| UI | Tailwind CSS 3 + shadcn/ui |
| Data | TanStack React Query v5 |
| Testing | Vitest |

## Mulai mengembangkan

Paket manajer resmi: **pnpm** (lihat `packageManager` di `package.json`).

**Setup lengkap** (lokal dengan/tanpa Docker, macOS & Windows, database, seed, troubleshooting): **[GUIDE.md](./GUIDE.md)**.

Ringkas:

```bash
pnpm install
cp .env.example .env   # sesuaikan DATABASE_URL & NEXTAUTH_*
pnpm run db:generate && pnpm run db:migrate && pnpm run db:seed
pnpm dev
```

Buka [http://localhost:3000](http://localhost:3000). Setelah seed:

| Peran | Email | Password |
|-------|--------|----------|
| Admin (PPK) | admin@example.com | Admin123! |
| Ketua tim | ketua@example.com | Test123! |
| Anggota | pegawai@example.com | Test123! |

## Dokumentasi

| File | Isi |
|------|-----|
| [GUIDE.md](./GUIDE.md) | Cheat sheet: setup, perintah, testing Vitest, uji manual |
| [CLAUDE.md](./CLAUDE.md) | Konvensi codebase & panduan untuk asisten AI / developer |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Arsitektur layer, alur request, authorization |
| [docs/PRD.md](./docs/PRD.md) | Product requirements (ringkas) |
| [docs/PERFORMANCE-OPTIMIZATION.md](./docs/PERFORMANCE-OPTIMIZATION.md) | Backlog optimasi performa (todo) |

## Struktur repository

```
├── prisma/           # Schema, migrations, seed
├── src/
│   ├── app/          # App Router, API v1
│   ├── core/         # Domain, use cases
│   ├── infrastructure/
│   ├── presentation/
│   └── shared/
├── tests/            # Vitest
├── docs/             # PRD, arsitektur, backlog performa
├── GUIDE.md
└── CLAUDE.md
```

## Perintah yang sering dipakai

| Perintah | Keterangan |
|----------|------------|
| `pnpm dev` | Server pengembangan (port 3000) |
| `pnpm run build` / `pnpm start` | Build & production |
| `pnpm run lint` / `pnpm run type-check` | Kualitas kode |
| `pnpm test` / `pnpm run test:ui` | Test |
| `pnpm run db:generate` | Generate client Prisma (wajib setelah ubah schema) |
| `pnpm run db:migrate` | Migrasi database |
| `pnpm run db:seed` | Data contoh |
| `pnpm run db:studio` | Prisma Studio |

## Kontribusi

1. Ikuti Clean Architecture; jangan melewati layer domain.
2. Domain baru: Entity → repository interface → use cases → validasi Zod → Prisma → route API → hook → halaman.
3. Tulis atau perbarui test untuk logika bisnis yang berubah.
4. Perbarui **[GUIDE.md](./GUIDE.md)** jika ada perintah atau tata cara pengembangan baru.

## Lisensi

Private — internal use only.
