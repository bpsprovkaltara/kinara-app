# Plan 015: Pasang TimBahanPanel ke halaman /tim (integrasi 90% selesai)

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- "src/presentation/components/tim/tim-bahan-panel.tsx" "src/app/(dashboard)/tim/page.tsx" "src/app/(dashboard)/tim/"`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: 003 (GET /tim/[id]/bahan kini bermembership-check — panel jadi aman & benar)
- **Category**: direction
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`TimBahanPanel` — panel lampir/lepas bahan unit ke tim — komponennya SELESAI
dan backendnya LIVE (`/api/v1/tim/[id]/bahan` + `[bahanId]`, hook
`useTimBahanList/useAttachTimBahan/useDetachTimBahan` di
`src/presentation/hooks/use-bahan.ts:183-208`), tetapi tidak dirender di mana
pun. TODO di file sendiri menuliskan instruksi pemasangannya. Fitur
bahan-level-tim tidak bisa dijangkau user. Ini leverage termurah di daftar:
satu langkah wiring terakhir.

## Current state

`src/presentation/components/tim/tim-bahan-panel.tsx:7-14` (verbat):

```ts
 * TODO Integrasi: Panel ini belum dipasang di halaman /tim karena halaman tersebut
 * menggunakan dialog per-tim (bukan detail page terpisah). Untuk memasangnya:
 *   1. Buka src/app/(dashboard)/tim/page.tsx
 *   2. Di dalam dialog "Kelola Anggota" (MANAGE MEMBERS DIALOG) atau buat tab baru,
 *      tambahkan <TimBahanPanel timId={selectedTim.id} /> saat selectedTim tidak null.
 *   Contoh: ganti konten MemberManagementPanel dengan Tabs (Anggota | Bahan)
 *   dan render TimBahanPanel di tab Bahan.
```

- `src/app/(dashboard)/tim/page.tsx` — halaman tim (dipecah dari god component
  di refactor/v2, ~589 baris); dialog kelola anggota memakai
  `MemberManagementPanel` (baca file untuk struktur dialog + state
  `selectedTim`).
- Komponen UI tersedia: shadcn `Tabs` (cek `src/presentation/components/ui/tabs.tsx`
  ada; bila belum — lihat STOP).
- Konvensi UI: komponen domain di `src/presentation/components/tim/`, bahasa
  UI Indonesia.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Type check | `pnpm type-check` | exit 0 |
| Lint | `pnpm lint` | exit 0 |
| Dev smoke | `pnpm dev` → buka /tim → dialog kelola tim | panel muncul di tab Bahan |

## Scope

**In scope**:
- `src/app/(dashboard)/tim/page.tsx` (atau komponen dialog member yang
  diambilnya — ikuti struktur existing; bila dialog sudah terekstrak ke
  `src/presentation/components/tim/`, ubah file komponen itu)
- Buat `src/presentation/components/tim/tim-manage-dialog.tsx` HANYA bila
  dialog belum terekstrak dan page.tsx terlalu padat untuk disuntik langsung
  (pertimbangkan dulu menambah di komponen existing — diff minimum menang)

**Out of scope**:
- Mengubah `tim-bahan-panel.tsx` (kecuali menghapus blok TODO setelah terpasang
  — itu boleh dan dianjurkan).
- Backend, hook, policy (plan 003 sudah urus).
- Perombakan UI lain di halaman tim.

## Git workflow

Branch `feat/015-tim-bahan-panel`; commit `feat(tim): pasang panel bahan pada dialog kelola tim`. Tidak push.

## Steps

### Step 1: Baca struktur dialog

Baca `src/app/(dashboard)/tim/page.tsx` + komponen dialog member yang
dipakainya. Identifikasi: state tim terpilih, tempat render panel, komponen
`Tabs`/`TabsList`/`TabsTrigger`/`TabsContent` tersedia di
`src/presentation/components/ui/tabs.tsx` (bila tidak ada file ini — STOP).

### Step 2: Wiring Tabs

Sesuai instruksi TODO: konten dialog menjadi Tabs "Anggota" (isi lama:
`MemberManagementPanel`) dan "Bahan" (`<TimBahanPanel timId={selectedTim.id} />`).
Pertahankan perilaku dialog lama (ukuran, tombol, dsb.) — hanya menambah
dimensi tab. Hapus blok TODO di `tim-bahan-panel.tsx:7-14` setelah terpasang
(ubah header JSDoc menjadi deskripsi biasa tanpa "belum dipasang").

### Step 3: Smoke manual

`pnpm dev` → login akun ketua (seed: ketua@kinara.dev / Ketua123! dari
`.env.example` catatan seed) → /tim → dialog kelola → tab Bahan: daftar
termuat (GET `/tim/{id}/bahan`), attach bahan dari library unit → muncul di
daftar; detach bekerja. Anggota non-tim membuka dialog → 403 policy
(konfirmasi visibilitas error handled UI — bila panel menampilkan error mentah,
bungkus dengan toast `sonner` pola yang dipakai komponen sebelah).

## Test plan

- Tidak ada test otomatis baru (UI wiring; coverage presentation di-exclude
  by design). Gerbang: type-check + lint + smoke manual Step 3 (laporkan
  hasil smoke di laporan eksekusi).

## Done criteria

- [ ] `pnpm type-check` + `pnpm lint` exit 0
- [ ] Tab Bahan tampil dan round-trip attach/detach terbukti di smoke manual
- [ ] Blok TODO di `tim-bahan-panel.tsx` dihapus
- [ ] Diff minimal — tidak ada komponen lain yang ikut berubah
- [ ] `plans/README.md` diperbarui

## STOP conditions

- `ui/tabs.tsx` tidak ada (shadcn tabs belum di-add) — jangan add registry
  sendiri tanpa instruksi; LAPORKAN (menambah komponen shadcn = keputusan,
  butuh `npx shadcn@latest add tabs` dengan persetujuan operator).
- Dialog member di /tim ternyata tidak punya state `selectedTim` persisten
  (menghancurkan asumsi TODO) — laporkan struktur aktual sebelum memaksakan.
- Smoke Step 3 menemukan error 403 bagi ANGGOTA tim sah (bukan outsider) —
  itu berarti policy plan 003 terlalu ketat untuk kasus ini; laporkan
  (jangan melonggarkan policy sendirian).

## Maintenance notes

- Setelah terpasang, `useTimBahanList` invalidasi sudah benar per-hook —
  tidak perlu sinkronisasi manual dengan query tim.
- Kandidat lanjutan: panel bahan di detail proyek/kegiatan memakai komponen
  serupa (hook sudah ada) — catat sebagai backlog, bukan scope ini.
