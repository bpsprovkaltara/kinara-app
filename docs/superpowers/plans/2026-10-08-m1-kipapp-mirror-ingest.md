# M1 — Mirror & Ingest Graf KIPAPP: Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pipeline impor KIPAPP menjadi mirror jalur inti yang last-sync-wins, per-entri transaksional, ber-lease, dan punya scope baru `rk_proyek` (satu `RKAnggota` per `rkproyekid`), plus cutover aman untuk RK kasar importer lama.

**Architecture:** `kipapp-import-service.ts` yang monolitik dipecah per tanggung jawab di `src/application/services/kipapp/`: runner entri (validasi + transaksi per unit + counter/status), resolver graf bersama (kepemilikan per entitas), satu handler per scope, modul lease/dedup raw (pola fencing dari sync Menara), modul cutover RK lama, dan service orkestrasi yang di-wire lewat `application/composition/kipapp.ts`. Route import/reprocess tetap boundary tipis.

**Tech Stack:** Next.js 16.2 route handler, TypeScript 5.7 strict, Prisma 6.19 (PostgreSQL 16, `$transaction` interaktif, `$queryRaw`/`$executeRaw`), Zod 3.24, Vitest 3.

**Spec:** `docs/superpowers/specs/2026-10-08-m1-kipapp-mirror-ingest-design.md` (catatan review: `docs/superpowers/specs/2026-10-08-m1-kipapp-mirror-ingest-review.md`).

## Global Constraints

- Lokal memakai **pnpm** (`packageManager: pnpm@10.30.0`); jangan menambah dependency; jangan menyentuh `pnpm-lock.yaml`/`package-lock.json`.
- Integration test **wajib** memakai database bernama persis `kinara_test` lewat `.env.test`. Bila `.env.test` belum ada: salin dari `.env.test.example`, pastikan `DATABASE_URL` berakhiran `/kinara_test`, baru jalankan `pnpm test:setup`.
- **Dilarang:** `pnpm db:reset`, `prisma migrate reset`, `pnpm db:push`, `prisma migrate dev` terhadap DB development, atau query mutasi ke DB selain `kinara_test` tanpa konfirmasi eksplisit user.
- `src/core/` tidak disentuh. Selalu impor Prisma singleton dari `src/infrastructure/database/prisma/client.ts` di `src/`; `new PrismaClient()` hanya di `scripts/` dan test.
- Komentar berbahasa Indonesia, identifier Inggris. Komentar hanya untuk alasan/constraint/kontrak publik.
- Soft delete adalah invariant: query aktif memfilter `deletedAt: null`; tidak ada hard delete domain. Jangan memakai pola `@@unique([…, deletedAt])`.
- Kontrak status batch: `OK`/`PARTIAL`/`ERROR`; counter `inserted/updated/skipped/failed`. Pipeline **boleh** PARTIAL — jangan jadikan all-or-nothing.
- Response import: HTTP 201 `{ success: status !== 'ERROR', data: result }`. Reprocess: 200 untuk OK/PARTIAL, 400 untuk ERROR pipeline. Konflik pekerjaan raw → 409.
- Impor/reprocess hanya PPK/ADMIN_HR (`isAdminOrHR`).
- Identitas RK = `rkproyekid` (string, non-null, non-kosong); `rktimid` nullable dan **tidak** pernah menjadi fallback identitas; kode RK baru `RKA-KIPAPP-{rkproyekid}`.
- `AnggotaRKAnggota.kipappAnggotaId` menjadi index **non-unique**; `kipappRkId` tetap unique global.
- Hash payload tetap `sha256(JSON.stringify(payload))` dari `kipapp-hash.ts` (bukan canonical JSON).
- Commit hanya bila user mengizinkan commit pada sesi eksekusi. Pesan commit diakhiri baris `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

### Keputusan turunan yang perlu diketahui reviewer

1. **Kolom lease di `kipapp_raw_payload`** (`lease_token`, `lease_expires_at`). Spec §4.3 "tidak menambah kolom domain" tetap dipenuhi — ini kolom infrastruktur pipeline yang dibutuhkan §4.4 (klaim atomik + fencing), meniru `MenaraSyncState.leaseToken`.
2. **Fixture `rk_proyek` dibangun sintetis** dengan 31 key persis response capture `/api/v1/rk/proyek` dan pola kardinalitas yang sama (beberapa RK per `anggotaid`; level 2 dengan `rktimid = null` dan `timkerjaidlevel2 = null`). Menyalin capture akan membawa nama/NIP asli; builder sintetis adalah bentuk anonimisasinya. Test mengunci kesamaan key.
3. **Bug existing ikut diperbaiki:** `proyekEntrySchema` tidak mendeklarasikan `namatim` dan `rencanakinerjaketua`, sehingga Zod membuangnya dan importer lama selalu memakai nama fallback (`Tim {id}`, `RK {id}`). Kedua field ditambahkan.
4. **Pemetaan cutover = file JSON yang direview**, diterapkan lewat `scripts/kipapp-legacy-rk-cutover.ts apply --confirm`. Tidak ada tabel pemetaan baru.
5. **Resolusi periode tidak lagi mengubah `isActive`/`status`** periode lokal saat menautkan berdasarkan tahun (spec §4.1: fallback bukan alasan mengubah status baris lokal). Default `periodeid=8`/tahun berjalan dan `kodewilayah=6500`/`unitkerjaid=100` dipertahankan dari importer lama karena payload `tim_matriks` tidak membawa metadata itu.
6. **Recovery lease kedaluwarsa:** raw yang tertinggal `PROCESSING` dengan lease lewat waktu (worker mati) terlihat apa adanya di daftar batch dan dapat diklaim ulang lewat impor identik atau reprocess; fencing menjamin worker lama tidak bisa menulis lagi. Karena M1 tidak menyimpan riwayat percobaan (spec §4.4), percobaan baru langsung mereset counter/error alih-alih menulis status terminal terpisah untuk percobaan yang terputus.

## Review Focus

1. **Payload sama dengan urutan properti berbeda** → hash berbeda sehingga raw baru dibuat, tetapi tidak boleh ada entitas ganda dan semua baris terhitung `skipped`. Diuji di Task 8.
2. **Satu pegawai tercantum dua kali dalam roster satu entri `tim_matriks`** → entri tetap sukses, `AnggotaTim` hanya satu. Diuji di Task 5.
3. **`rencanakinerja` lebih dari 500 karakter** → disimpan terpotong 500 tanpa gagal, dan impor ulang menghasilkan `skipped`, bukan `updated` berulang. Diuji di Task 6.
4. **Reprocess raw yang payload-nya bukan array** (raw lama/rusak) → `ERROR` dengan pesan jelas, lease dilepas sehingga reprocess berikutnya tidak 409. Diuji di Task 8.
5. **ID numerik vs string untuk entitas sama** (`123` dan `"123"` dalam satu payload) → dinormalisasi menjadi satu identitas dan dilipat sebagai duplikat identik. Diuji di Task 3 (fold) dan Task 2 (normalisasi).

---

## Peta File

| File | Status | Tanggung jawab |
|---|---|---|
| `prisma/schema.prisma` | Modify | `kipappAnggotaId` non-unique; kolom lease raw |
| `prisma/migrations/20261008120000_kipapp_m1_ingest/migration.sql` | Create | SQL index + kolom |
| `src/shared/validations/kipapp.validation.ts` | Modify | scope `rk_proyek`, envelope array, schema baris RK |
| `src/application/services/kipapp/kipapp-entry.ts` | Create | error/counter/status, validasi per entri, runner transaksi per unit |
| `src/application/services/kipapp/kipapp-resolvers.ts` | Create | periode, organisasi, pegawai, tim, anggota tim, rantai IKU stub→RK Ketua, proyek, PIC |
| `src/application/services/kipapp/kipapp-scope-tim-matriks.ts` | Create | handler scope `tim_matriks` |
| `src/application/services/kipapp/kipapp-scope-proyek.ts` | Create | handler scope `proyek` (tanpa RKAnggota) |
| `src/application/services/kipapp/kipapp-rk-anggota.ts` | Create | `upsertRkFromRow`, `rkAnggotaCode` |
| `src/application/services/kipapp/kipapp-scope-rk-proyek.ts` | Create | handler scope `rk_proyek` |
| `src/application/services/kipapp/kipapp-scopes.ts` | Create | registry scope → handler |
| `src/application/services/kipapp/kipapp-raw-lease.ts` | Create | dedup, klaim lease, fence, finalisasi |
| `src/application/services/kipapp/kipapp-import-service.ts` | Rewrite | orkestrasi import/reprocess + invalidasi |
| `src/application/services/kipapp/kipapp-legacy-cutover.ts` | Create | inventaris, grup RK lama, penerapan pemetaan |
| `src/application/composition/kipapp.ts` | Create | wiring service |
| `src/app/api/v1/integrations/kipapp/import/route.ts` | Modify | pakai composition, parse aman |
| `src/app/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess/route.ts` | Modify | pakai composition |
| `scripts/kipapp-legacy-rk-cutover.ts` | Create | CLI preflight/apply |
| `tests/integration/kipapp/m1-graph.ts` | Create | builder graf sintetis + seed |
| `tests/integration/kipapp/m1-*.test.ts` | Create | test integrasi per task |
| `tests/integration/kipapp/import-*.test.ts` | Modify | migrasi ke service baru |
| `tests/unit/validations/kipapp.validation.test.ts` | Create | schema |
| `tests/unit/application/kipapp-entry.test.ts` | Create | runner tanpa DB |
| `tests/unit/integrations/kipapp-routes.test.ts` | Create | boundary route |
| `CLAUDE.md` | Modify | bullet integrasi KIPAPP |

---

### Task 1: Schema & migration constraint

**Files:**
- Modify: `prisma/schema.prisma` (model `AnggotaRKAnggota` ±baris 475–490, model `KipappRawPayload` ±baris 784–800)
- Create: `prisma/migrations/20261008120000_kipapp_m1_ingest/migration.sql`
- Test: `tests/integration/kipapp/m1-constraints.test.ts`

**Interfaces:**
- Consumes: —
- Produces: kolom Prisma `KipappRawPayload.leaseToken: string | null`, `KipappRawPayload.leaseExpiresAt: Date | null`; `AnggotaRKAnggota.kipappAnggotaId` tidak lagi `@unique` (tidak bisa dipakai di `findUnique`).

- [ ] **Step 1: Siapkan DB test**

Pastikan `.env.test` ada dan `DATABASE_URL` menunjuk `kinara_test`:

```bash
test -f .env.test || cp .env.test.example .env.test
grep -E '^DATABASE_URL=.*/kinara_test(\?|"|$)' .env.test
pnpm test:setup
```

Expected: `grep` mencetak satu baris; `test:setup` selesai tanpa error. Bila `grep` kosong, BERHENTI dan minta user mengisi `DATABASE_URL`.

- [ ] **Step 2: Tulis test constraint yang gagal**

Create `tests/integration/kipapp/m1-constraints.test.ts`:

```ts
import { afterAll, describe, expect, it } from 'vitest';
import { Prisma, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const prefix = `${Date.now() % 10_000_000}`.padStart(7, '0') + `${Math.floor(Math.random() * 90) + 10}`;

/** Rantai minimal Periode→IKU→Tim→RKKetua→Proyek→2 RKAnggota untuk menguji constraint association. */
async function createRkChain() {
  const year = 3000 + Math.floor(Math.random() * 6000);
  const periode = await prisma.periodeKinerja.create({
    data: { name: `Uji ${prefix}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) },
  });
  const tim = await prisma.tim.create({ data: { name: `Tim ${prefix}` } });
  const iku = await prisma.iKU.create({ data: { periodeId: periode.id, code: `IKU-${prefix}`, name: 'IKU uji', target: 100 } });
  const rkKetua = await prisma.rKKetua.create({ data: { ikuId: iku.id, timId: tim.id, code: `RKK-${prefix}`, name: 'RK ketua uji' } });
  const proyek = await prisma.proyek.create({ data: { rkKetuaId: rkKetua.id, code: `PRY-${prefix}`, name: 'Proyek uji' } });
  const rkA = await prisma.rKAnggota.create({ data: { proyekId: proyek.id, code: `A-${prefix}`, name: 'RK A' } });
  const rkB = await prisma.rKAnggota.create({ data: { proyekId: proyek.id, code: `B-${prefix}`, name: 'RK B' } });
  const nip = `1990${prefix.padStart(10, '0')}0001`;
  await seedMenaraEmployees(prisma, [{ pegawaiid: `${prefix}1`, nipbaru: nip, nama: 'Pegawai constraint' }]);
  const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip } });
  return { rkA, rkB, pegawai };
}

describe('constraint M1 anggota_rk_anggota', () => {
  afterAll(async () => { await prisma.$disconnect(); });

  it('satu kipappAnggotaId boleh dipakai beberapa RK, kipappRkId tetap unik', async () => {
    const { rkA, rkB, pegawai } = await createRkChain();
    const anggotaid = `${prefix}77`;
    await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: rkA.id, pegawaiId: pegawai.id, kipappAnggotaId: anggotaid, kipappRkId: `${prefix}801` } });
    await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: rkB.id, pegawaiId: pegawai.id, kipappAnggotaId: anggotaid, kipappRkId: `${prefix}802` } });
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappAnggotaId: anggotaid } })).toBe(2);

    await expect(
      prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: rkB.id, pegawaiId: pegawai.id, kipappRkId: `${prefix}801` } }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });

  it('kipapp_raw_payload punya kolom lease', async () => {
    const columns = await prisma.$queryRaw<Array<{ column_name: string }>>`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'kipapp_raw_payload' AND column_name IN ('lease_token', 'lease_expires_at')`;
    expect(columns.map((c) => c.column_name).sort()).toEqual(['lease_expires_at', 'lease_token']);
  });
});
```

- [ ] **Step 3: Jalankan test, pastikan gagal**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-constraints.test.ts`
Expected: FAIL — create association kedua melempar `Unique constraint failed on the fields: (kipapp_anggota_id)` dan test kolom lease mendapat `[]`.

- [ ] **Step 4: Ubah schema**

Di `prisma/schema.prisma`, model `AnggotaRKAnggota`, ganti baris `kipappAnggotaId` dan tambahkan index:

```prisma
  /// Referensi keanggotaan proyek KIPAPP; satu anggotaid dapat dipakai beberapa RK (bukan kunci upsert).
  kipappAnggotaId String?   @map("kipapp_anggota_id")
  kipappRkId      String?   @unique @map("kipapp_rk_id")
```

dan tepat sebelum `@@map("anggota_rk_anggota")`:

```prisma
  @@index([kipappAnggotaId])
```

Di model `KipappRawPayload`, setelah baris `errorMessage`:

```prisma
  /// Lease pemrosesan (fencing): hanya pemegang token aktif yang boleh menulis hasil.
  leaseToken     String?           @map("lease_token")
  leaseExpiresAt DateTime?         @map("lease_expires_at")
```

dan sebelum `@@map("kipapp_raw_payload")`:

```prisma
  @@index([scope, payloadHash])
```

- [ ] **Step 5: Tulis migration**

Create `prisma/migrations/20261008120000_kipapp_m1_ingest/migration.sql`:

```sql
-- M1 KIPAPP ingest (spec §4.3–§4.4).
-- anggotaid adalah referensi keanggotaan proyek: beberapa RK aktif boleh memakai nilai yang sama.
-- Sengaja index biasa, bukan partial unique.
DROP INDEX IF EXISTS "anggota_rk_anggota_kipapp_anggota_id_key";
CREATE INDEX "anggota_rk_anggota_kipapp_anggota_id_idx" ON "anggota_rk_anggota"("kipapp_anggota_id");

-- Lease + fencing pemrosesan raw payload (pola sama dengan menara_sync_state).
ALTER TABLE "kipapp_raw_payload" ADD COLUMN "lease_token" TEXT,
ADD COLUMN "lease_expires_at" TIMESTAMP(3);

CREATE INDEX "kipapp_raw_payload_scope_payload_hash_idx" ON "kipapp_raw_payload"("scope", "payload_hash");
```

- [ ] **Step 6: Generate client, deploy ke kinara_test, cek tidak ada drift**

```bash
pnpm db:generate
pnpm test:setup
set -a; . ./.env.test; set +a
pnpm exec prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code
```

Expected: `migrate diff` mencetak `No difference detected.` dan exit 0. Bila ada diff, sesuaikan SQL migration (bukan schema) sampai kosong.

- [ ] **Step 7: Jalankan test, pastikan lulus**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-constraints.test.ts`
Expected: PASS (2 test).

- [ ] **Step 8: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20261008120000_kipapp_m1_ingest tests/integration/kipapp/m1-constraints.test.ts src/infrastructure/database/prisma/generated-client
git commit -m "feat(kipapp): kipappAnggotaId non-unik dan kolom lease raw payload"
```

(Sertakan `generated-client` hanya bila direktori itu memang ter-track git; cek dengan `git status --short src/infrastructure/database/prisma/generated-client`.)

---

### Task 2: Validasi — scope `rk_proyek`, envelope, schema baris RK

**Files:**
- Modify: `src/shared/validations/kipapp.validation.ts`
- Modify: `src/application/services/kipapp/kipapp-import-service.ts:606` (signature transisi, satu baris)
- Test: `tests/unit/validations/kipapp.validation.test.ts`

**Interfaces:**
- Consumes: —
- Produces:
  - `KipappScopeEnum = z.enum(['tim_matriks', 'proyek', 'rk_proyek'])`, `type KipappScope`
  - `kipappImportSchema` dengan `payload: unknown[]` (min 1)
  - `rkProyekEntrySchema`, `type RkProyekEntry = { rkproyekid: string; rktimid: string | null; anggotaid: string; pegawaiid: string; proyekid: string; rkketuaid: string; timkerjaid: string; timkerjaidlevel2: string | null; rencanakinerja: string; nipbaru?: string; periodeid?: number | string; tahun?: number | string }`
  - `type TimMatriksEntry = z.infer<typeof timMatriksEntrySchema>`, `type ProyekEntry = z.infer<typeof proyekEntrySchema>` (sekarang memuat `namatim?: string`, `rencanakinerjaketua?: string`)

- [ ] **Step 1: Tulis test yang gagal**

Create `tests/unit/validations/kipapp.validation.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  kipappImportSchema,
  proyekEntrySchema,
  rkProyekEntrySchema,
} from '@/shared/validations/kipapp.validation';

const baseRow = {
  rkproyekid: 9001, rktimid: '9002', anggotaid: 31, pegawaiid: '41', proyekid: '51',
  rkketuaid: '61', timkerjaid: 71, timkerjaidlevel2: '72', rencanakinerja: 'Menyusun publikasi',
  nipbaru: '199001012020011001', namapegawai: 'dibuang', isused: 0,
};

describe('kipappImportSchema', () => {
  it('menerima scope rk_proyek dengan payload array', () => {
    const parsed = kipappImportSchema.parse({ scope: 'rk_proyek', payload: [{}] });
    expect(parsed).toMatchObject({ scope: 'rk_proyek', source: 'manual' });
  });

  it('menolak payload kosong, bukan array, dan scope tak dikenal', () => {
    expect(kipappImportSchema.safeParse({ scope: 'proyek', payload: [] }).success).toBe(false);
    expect(kipappImportSchema.safeParse({ scope: 'proyek', payload: { a: 1 } }).success).toBe(false);
    expect(kipappImportSchema.safeParse({ scope: 'skp', payload: [{}] }).success).toBe(false);
  });
});

describe('rkProyekEntrySchema', () => {
  it('menormalisasi ID numerik ke string dan membuang key tak dikenal', () => {
    const row = rkProyekEntrySchema.parse(baseRow);
    expect(row).toMatchObject({ rkproyekid: '9001', anggotaid: '31', timkerjaid: '71', rktimid: '9002' });
    expect(row).not.toHaveProperty('namapegawai');
  });

  it('ID numerik dan string untuk RK sama menghasilkan nilai identik', () => {
    const a = rkProyekEntrySchema.parse(baseRow);
    const b = rkProyekEntrySchema.parse({ ...baseRow, rkproyekid: '9001', anggotaid: '31', timkerjaid: '71' });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('menerima rktimid dan timkerjaidlevel2 null atau hilang (level 2)', () => {
    const nulls = rkProyekEntrySchema.parse({ ...baseRow, rktimid: null, timkerjaidlevel2: null });
    expect(nulls.rktimid).toBeNull();
    expect(nulls.timkerjaidlevel2).toBeNull();
    const { rktimid: _r, timkerjaidlevel2: _t, ...missing } = baseRow;
    expect(rkProyekEntrySchema.parse(missing).rktimid).toBeNull();
  });

  it('menolak rkproyekid null, kosong, atau spasi', () => {
    for (const rkproyekid of [null, '', '   ', undefined]) {
      expect(rkProyekEntrySchema.safeParse({ ...baseRow, rkproyekid }).success).toBe(false);
    }
  });

  it('menolak rencanakinerja kosong dan proyekid hilang', () => {
    expect(rkProyekEntrySchema.safeParse({ ...baseRow, rencanakinerja: ' ' }).success).toBe(false);
    const { proyekid: _p, ...noProyek } = baseRow;
    expect(rkProyekEntrySchema.safeParse(noProyek).success).toBe(false);
  });
});

describe('proyekEntrySchema', () => {
  it('mempertahankan namatim dan rencanakinerjaketua', () => {
    const entry = proyekEntrySchema.parse({
      proyekid: 1, namaproyek: 'P', rkketuaid: 2, namatim: 'Tim Statistik', rencanakinerjaketua: 'RK Ketua',
    });
    expect(entry).toMatchObject({ namatim: 'Tim Statistik', rencanakinerjaketua: 'RK Ketua' });
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm test:unit -- tests/unit/validations/kipapp.validation.test.ts`
Expected: FAIL — `rkProyekEntrySchema` tidak diekspor; scope `rk_proyek` ditolak.

- [ ] **Step 3: Implementasi**

Di `src/shared/validations/kipapp.validation.ts`, ganti blok `KipappScopeEnum` dan `kipappImportSchema`:

```ts
export const KipappScopeEnum = z.enum(['tim_matriks', 'proyek', 'rk_proyek']);
export type KipappScope = z.infer<typeof KipappScopeEnum>;

/** Envelope impor: payload wajib array entri tidak kosong; isi entri divalidasi per entri oleh pipeline. */
export const kipappImportSchema = z.object({
  scope: KipappScopeEnum,
  source: z.string().min(1).default('manual'),
  payload: z.array(z.unknown()).min(1, 'Payload harus berupa array entri yang tidak kosong'),
  externalKey: z.string().optional(),
});
```

Di `proyekEntrySchema`, tambahkan dua field setelah `rkketuaid`:

```ts
  rencanakinerjaketua: z.string().optional(),
  namatim: z.string().optional(),
```

Di akhir file, tambahkan:

```ts
export type TimMatriksEntry = z.infer<typeof timMatriksEntrySchema>;
export type ProyekEntry = z.infer<typeof proyekEntrySchema>;

const requiredId = z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(1));
const nullableId = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((value) => (value === undefined || value === null ? null : String(value)));

/**
 * Satu baris response KIPAPP `/api/v1/rk/proyek` (spec M1 §4.2).
 * Identitas RK adalah `rkproyekid`; `rktimid` boleh null (tim level 2) dan bukan fallback identitas.
 */
export const rkProyekEntrySchema = z.object({
  rkproyekid: requiredId,
  rktimid: nullableId,
  anggotaid: requiredId,
  pegawaiid: requiredId,
  proyekid: requiredId,
  rkketuaid: requiredId,
  timkerjaid: requiredId,
  timkerjaidlevel2: nullableId,
  rencanakinerja: z.string().trim().min(1),
  nipbaru: z.string().optional(),
  periodeid: z.union([z.number(), z.string()]).optional(),
  tahun: z.union([z.number(), z.string()]).optional(),
});

export type RkProyekEntry = z.infer<typeof rkProyekEntrySchema>;
```

Transisi agar `pnpm type-check` tetap hijau sampai Task 8 mengganti service: di `src/application/services/kipapp/kipapp-import-service.ts` fungsi `importKipappPayload`, ubah tipe input

```ts
    scope: 'tim_matriks' | 'proyek';
```

menjadi

```ts
    scope: string;
```

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `pnpm test:unit -- tests/unit/validations/kipapp.validation.test.ts && pnpm type-check`
Expected: PASS; type-check bersih.

- [ ] **Step 5: Commit**

```bash
git add src/shared/validations/kipapp.validation.ts src/application/services/kipapp/kipapp-import-service.ts tests/unit/validations/kipapp.validation.test.ts
git commit -m "feat(kipapp): validasi scope rk_proyek dan envelope payload array"
```

---

### Task 3: Runner entri (validasi per entri, transaksi per unit, status)

**Files:**
- Create: `src/application/services/kipapp/kipapp-entry.ts`
- Test: `tests/unit/application/kipapp-entry.test.ts`

**Interfaces:**
- Consumes: —
- Produces (semua diekspor dari `kipapp-entry.ts`):
  - `type Tx = Prisma.TransactionClient`
  - `type ImportStatus = 'OK' | 'PARTIAL' | 'ERROR'`
  - `type ImportCounters = { inserted: number; updated: number; skipped: number; failed: number }`
  - `type EntityCounters = { inserted: number; updated: number; skipped: number }`
  - `type KipappEntryErrorCode = 'VALIDATION_ERROR' | 'DUPLICATE_ID_CONFLICT' | 'PARENT_MISSING' | 'HIERARCHY_CONFLICT' | 'OWNERSHIP_CONFLICT' | 'KIPAPP_ID_SOFT_DELETED' | 'PEGAWAI_UNRESOLVED' | 'LEGACY_RK_MAPPING_REQUIRED' | 'AKTIVITAS_CODE_COLLISION' | 'ENTRY_FAILED'`
  - `type EntryErrorDetail = { entryIndex: number; externalId?: string; code: KipappEntryErrorCode | 'NOT_PROCESSED' | 'LEASE_LOST'; message: string }`
  - `class KipappEntryError extends Error { code: KipappEntryErrorCode }`
  - `class KipappLeaseLostError extends Error { code: 'LEASE_LOST' }`
  - `emptyEntityCounters(): EntityCounters`, `record(c: EntityCounters, outcome: keyof EntityCounters): void`
  - `tombstoneError(entity: string, kipappId: string | number): KipappEntryError`
  - `type ValidEntry<T> = { index: number; value: T }`, `type EntryUnit<U> = { entries: number[]; externalId?: string; value: U }`
  - `type KipappScopeHandler<T, U> = { schema; prepareUnits(prisma: PrismaClient, valid: ValidEntry<T>[]): Promise<{ units: EntryUnit<U>[]; errors: EntryErrorDetail[] }>; apply(tx: Tx, value: U, counters: EntityCounters): Promise<void> }`
  - `type Fence = (tx: Tx) => Promise<void>`, `noFence: Fence`
  - `type EntryRunResult = { status: ImportStatus; counters: ImportCounters; errorDetails: EntryErrorDetail[]; committedUnits: number; errorMessage?: string }`
  - `KIPAPP_ENTRY_TX_OPTIONS`, `singleUnits(valid, idOf)`, `foldDuplicateIds(valid, idOf)`, `errorRun(message): EntryRunResult`, `runEntries(prisma, handler, payload, fence): Promise<EntryRunResult>`

- [ ] **Step 1: Tulis test yang gagal**

Create `tests/unit/application/kipapp-entry.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Prisma, type PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  KipappEntryError,
  KipappLeaseLostError,
  foldDuplicateIds,
  noFence,
  record,
  runEntries,
  singleUnits,
  type Fence,
  type KipappScopeHandler,
} from '@/application/services/kipapp/kipapp-entry';

type Row = { id: string; fail?: 'entry' | 'prisma' | 'fatal' | 'after-write' };

const fakePrisma = {
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({}),
} as unknown as PrismaClient;

const handler: KipappScopeHandler<Row, Row> = {
  schema: z.object({ id: z.string().min(1), fail: z.enum(['entry', 'prisma', 'fatal', 'after-write']).optional() }),
  prepareUnits: async (_prisma, valid) => ({ units: singleUnits(valid, (row) => row.id), errors: [] }),
  apply: async (_tx, row, counters) => {
    if (row.fail === 'entry') throw new KipappEntryError('PARENT_MISSING', 'induk hilang');
    if (row.fail === 'prisma') {
      throw new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'test', meta: { target: ['code'] } });
    }
    if (row.fail === 'fatal') throw new Error('koneksi putus');
    record(counters, 'inserted');
    if (row.fail === 'after-write') throw new KipappEntryError('HIERARCHY_CONFLICT', 'konflik setelah write');
  },
};

describe('runEntries', () => {
  it('semua entri sukses → OK', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: 'b' }], noFence);
    expect(run).toMatchObject({ status: 'OK', counters: { inserted: 2, failed: 0 }, committedUnits: 2, errorDetails: [] });
  });

  it('entri invalid di tengah tidak menghalangi entri berikutnya → PARTIAL', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: '' }, { id: 'c' }], noFence);
    expect(run.status).toBe('PARTIAL');
    expect(run.counters).toMatchObject({ inserted: 2, failed: 1 });
    expect(run.errorDetails).toEqual([expect.objectContaining({ entryIndex: 1, code: 'VALIDATION_ERROR' })]);
  });

  it('error entri dan constraint DB dicatat per entri', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a', fail: 'entry' }, { id: 'b', fail: 'prisma' }, { id: 'c' }], noFence);
    expect(run.status).toBe('PARTIAL');
    expect(run.errorDetails.map((d) => [d.entryIndex, d.code, d.externalId])).toEqual([
      [0, 'PARENT_MISSING', 'a'],
      [1, 'ENTRY_FAILED', 'b'],
    ]);
    expect(run.errorMessage).toBe('induk hilang');
  });

  it('counter write yang rollback tidak ikut dihitung', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a', fail: 'after-write' }, { id: 'b' }], noFence);
    expect(run.counters).toMatchObject({ inserted: 1, failed: 1 });
  });

  it('semua entri gagal → ERROR', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: '' }, { id: 'b', fail: 'entry' }], noFence);
    expect(run.status).toBe('ERROR');
    expect(run.committedUnits).toBe(0);
  });

  it('kegagalan infrastruktur menghentikan loop: sisa entri NOT_PROCESSED, commit sebelumnya tetap dilaporkan', async () => {
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: 'b', fail: 'fatal' }, { id: 'c' }], noFence);
    expect(run.status).toBe('ERROR');
    expect(run.counters).toMatchObject({ inserted: 1, failed: 2 });
    expect(run.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[1, 'NOT_PROCESSED'], [2, 'NOT_PROCESSED']]);
    expect(run.errorMessage).toContain('koneksi putus');
  });

  it('lease hilang menghentikan loop dengan kode LEASE_LOST', async () => {
    let calls = 0;
    const fence: Fence = async () => { calls += 1; if (calls === 2) throw new KipappLeaseLostError(); };
    const run = await runEntries(fakePrisma, handler, [{ id: 'a' }, { id: 'b' }, { id: 'c' }], fence);
    expect(run.status).toBe('ERROR');
    expect(run.errorDetails.map((d) => d.code)).toEqual(['LEASE_LOST', 'LEASE_LOST']);
    expect(run.counters.inserted).toBe(1);
  });

  it('payload kosong atau bukan array → ERROR tanpa memanggil handler', async () => {
    for (const payload of [[], { id: 'a' }, null]) {
      const run = await runEntries(fakePrisma, handler, payload, noFence);
      expect(run).toMatchObject({ status: 'ERROR', committedUnits: 0 });
      expect(run.errorMessage).toMatch(/array/);
    }
  });
});

describe('foldDuplicateIds', () => {
  it('duplikat identik dilipat menjadi satu entri kanonis', () => {
    const { units, errors } = foldDuplicateIds(
      [{ index: 0, value: { id: 'x', n: 1 } }, { index: 1, value: { id: 'y', n: 1 } }, { index: 2, value: { id: 'x', n: 1 } }],
      (v) => v.id,
    );
    expect(errors).toEqual([]);
    expect(units.map((u) => [u.externalId, u.entries])).toEqual([['x', [0]], ['y', [1]]]);
  });

  it('ID sama dengan data berbeda menggagalkan seluruh kemunculannya saja', () => {
    const { units, errors } = foldDuplicateIds(
      [{ index: 0, value: { id: 'x', n: 1 } }, { index: 1, value: { id: 'y', n: 1 } }, { index: 2, value: { id: 'x', n: 2 } }],
      (v) => v.id,
    );
    expect(units.map((u) => u.externalId)).toEqual(['y']);
    expect(errors.map((e) => [e.entryIndex, e.code])).toEqual([[0, 'DUPLICATE_ID_CONFLICT'], [2, 'DUPLICATE_ID_CONFLICT']]);
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm test:unit -- tests/unit/application/kipapp-entry.test.ts`
Expected: FAIL — modul `kipapp-entry` tidak ditemukan.

- [ ] **Step 3: Implementasi**

Create `src/application/services/kipapp/kipapp-entry.ts`:

```ts
/**
 * Modul: runner entri ingest KIPAPP (spec M1 §5).
 * Setiap unit entri ditulis dalam transaksinya sendiri: entri gagal tidak
 * menggagalkan entri lain (PARTIAL), write yang rollback tidak masuk counter,
 * dan kegagalan infrastruktur menghentikan loop dengan status ERROR.
 */

import { z } from 'zod';
import { Prisma, type PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export type Tx = Prisma.TransactionClient;
export type ImportStatus = 'OK' | 'PARTIAL' | 'ERROR';
export type ImportCounters = { inserted: number; updated: number; skipped: number; failed: number };
export type EntityCounters = Omit<ImportCounters, 'failed'>;

export type KipappEntryErrorCode =
  | 'VALIDATION_ERROR'
  | 'DUPLICATE_ID_CONFLICT'
  | 'PARENT_MISSING'
  | 'HIERARCHY_CONFLICT'
  | 'OWNERSHIP_CONFLICT'
  | 'KIPAPP_ID_SOFT_DELETED'
  | 'PEGAWAI_UNRESOLVED'
  | 'LEGACY_RK_MAPPING_REQUIRED'
  | 'AKTIVITAS_CODE_COLLISION'
  | 'ENTRY_FAILED';

/** Detail kegagalan yang dipersist di `KipappImportBatch.errorDetails` (indeks entri mulai 0). */
export type EntryErrorDetail = {
  entryIndex: number;
  externalId?: string;
  code: KipappEntryErrorCode | 'NOT_PROCESSED' | 'LEASE_LOST';
  message: string;
};

/** Kegagalan terduga satu entri; entri berikutnya tetap diproses. */
export class KipappEntryError extends Error {
  constructor(readonly code: KipappEntryErrorCode, message: string) {
    super(message);
    this.name = 'KipappEntryError';
  }
}

/** Lease raw sudah diambil worker lain: berhenti tanpa write lanjutan (fencing). */
export class KipappLeaseLostError extends Error {
  readonly code = 'LEASE_LOST' as const;
  constructor() {
    super('Lease raw payload KIPAPP hilang; pemrosesan dihentikan tanpa write lanjutan');
    this.name = 'KipappLeaseLostError';
  }
}

export function emptyEntityCounters(): EntityCounters {
  return { inserted: 0, updated: 0, skipped: 0 };
}

/** Mencatat hasil akhir satu baris domain dalam transaksi entri. */
export function record(counters: EntityCounters, outcome: keyof EntityCounters): void {
  counters[outcome] += 1;
}

/** ID KIPAPP milik baris soft-deleted: ditolak, tidak direstore otomatis (spec §4.6). */
export function tombstoneError(entity: string, kipappId: string | number): KipappEntryError {
  return new KipappEntryError(
    'KIPAPP_ID_SOFT_DELETED',
    `${entity} dengan ID KIPAPP ${kipappId} sudah dihapus (soft delete); pulihkan secara eksplisit sebelum impor ulang`,
  );
}

export type ValidEntry<T> = { index: number; value: T };

/** `entries` = indeks entri kanonis yang diwakili unit; duplikat identik tidak ikut dihitung. */
export type EntryUnit<U> = { entries: number[]; externalId?: string; value: U };

export type KipappScopeHandler<T, U> = {
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  prepareUnits(
    prisma: PrismaClient,
    valid: ValidEntry<T>[],
  ): Promise<{ units: EntryUnit<U>[]; errors: EntryErrorDetail[] }>;
  apply(tx: Tx, value: U, counters: EntityCounters): Promise<void>;
};

/** Dipanggil di awal setiap transaksi entri; melempar `KipappLeaseLostError` bila lease hilang. */
export type Fence = (tx: Tx) => Promise<void>;
export const noFence: Fence = async () => undefined;

export type EntryRunResult = {
  status: ImportStatus;
  counters: ImportCounters;
  errorDetails: EntryErrorDetail[];
  committedUnits: number;
  errorMessage?: string;
};

/** Roster tim besar melebihi batas default transaksi interaktif Prisma (5 detik). */
export const KIPAPP_ENTRY_TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 };

const EMPTY_PAYLOAD_MESSAGE = 'Payload harus berupa array entri yang tidak kosong';

export function errorRun(message: string): EntryRunResult {
  return {
    status: 'ERROR',
    counters: { inserted: 0, updated: 0, skipped: 0, failed: 0 },
    errorDetails: [],
    committedUnits: 0,
    errorMessage: message,
  };
}

export function singleUnits<T>(valid: ValidEntry<T>[], idOf: (value: T) => string): EntryUnit<T>[] {
  return valid.map(({ index, value }) => ({ entries: [index], externalId: idOf(value), value }));
}

/**
 * Melipat kemunculan berulang ID yang sama (spec §4.2): data identik diproses sekali;
 * data berbeda menggagalkan seluruh kemunculan ID itu sebelum write.
 */
export function foldDuplicateIds<T>(
  valid: ValidEntry<T>[],
  idOf: (value: T) => string,
): { units: EntryUnit<T>[]; errors: EntryErrorDetail[] } {
  const groups = new Map<string, ValidEntry<T>[]>();
  for (const entry of valid) {
    const id = idOf(entry.value);
    groups.set(id, [...(groups.get(id) ?? []), entry]);
  }
  const units: EntryUnit<T>[] = [];
  const errors: EntryErrorDetail[] = [];
  for (const [id, group] of groups) {
    const canonical = JSON.stringify(group[0].value);
    if (group.every((entry) => JSON.stringify(entry.value) === canonical)) {
      units.push({ entries: [group[0].index], externalId: id, value: group[0].value });
      continue;
    }
    for (const entry of group) {
      errors.push({
        entryIndex: entry.index,
        externalId: id,
        code: 'DUPLICATE_ID_CONFLICT',
        message: `ID ${id} muncul ${group.length}x dengan data berbeda dalam satu payload`,
      });
    }
  }
  return { units, errors };
}

function validateEntries<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  raw: unknown[],
): { valid: ValidEntry<T>[]; errors: EntryErrorDetail[] } {
  const valid: ValidEntry<T>[] = [];
  const errors: EntryErrorDetail[] = [];
  raw.forEach((item, index) => {
    const parsed = schema.safeParse(item);
    if (parsed.success) {
      valid.push({ index, value: parsed.data });
      return;
    }
    const message = parsed.error.issues.map((issue) => `${issue.path.join('.') || '(entri)'}: ${issue.message}`).join('; ');
    errors.push({ entryIndex: index, code: 'VALIDATION_ERROR', message });
  });
  return { valid, errors };
}

/** Error yang hanya menggagalkan satu unit; selain ini dianggap kegagalan infrastruktur. */
function isEntryLevel(error: unknown): error is KipappEntryError | Prisma.PrismaClientKnownRequestError {
  return error instanceof KipappEntryError || error instanceof Prisma.PrismaClientKnownRequestError;
}

function toDetail(error: KipappEntryError | Prisma.PrismaClientKnownRequestError) {
  if (error instanceof KipappEntryError) return { code: error.code, message: error.message };
  const target = error.meta?.target ? ` pada ${String(error.meta.target)}` : '';
  return { code: 'ENTRY_FAILED' as const, message: `Write ditolak database (${error.code}${target})` };
}

/** Menjalankan satu scope: validasi per entri → unit → transaksi per unit → status. */
export async function runEntries<T, U>(
  prisma: PrismaClient,
  handler: KipappScopeHandler<T, U>,
  payload: unknown,
  fence: Fence,
): Promise<EntryRunResult> {
  if (!Array.isArray(payload) || payload.length === 0) return errorRun(EMPTY_PAYLOAD_MESSAGE);

  const validated = validateEntries(handler.schema, payload);
  const prepared = await handler.prepareUnits(prisma, validated.valid);
  const errorDetails = [...validated.errors, ...prepared.errors];
  const counters: ImportCounters = { inserted: 0, updated: 0, skipped: 0, failed: errorDetails.length };
  let succeeded = 0;
  let committedUnits = 0;
  let fatalMessage: string | undefined;

  for (let i = 0; i < prepared.units.length; i += 1) {
    const unit = prepared.units[i];
    try {
      const unitCounters = await prisma.$transaction(async (tx) => {
        await fence(tx);
        const local = emptyEntityCounters();
        await handler.apply(tx, unit.value, local);
        return local;
      }, KIPAPP_ENTRY_TX_OPTIONS);
      // Counter digabung hanya setelah commit.
      counters.inserted += unitCounters.inserted;
      counters.updated += unitCounters.updated;
      counters.skipped += unitCounters.skipped;
      succeeded += unit.entries.length;
      committedUnits += 1;
    } catch (error) {
      if (isEntryLevel(error)) {
        counters.failed += unit.entries.length;
        const detail = toDetail(error);
        for (const entryIndex of unit.entries) errorDetails.push({ entryIndex, externalId: unit.externalId, ...detail });
        continue;
      }
      const leaseLost = error instanceof KipappLeaseLostError;
      fatalMessage = leaseLost
        ? (error as KipappLeaseLostError).message
        : `Pemrosesan dihentikan: ${error instanceof Error ? error.message : 'kegagalan tidak dikenal'}`;
      for (const rest of prepared.units.slice(i)) {
        for (const entryIndex of rest.entries) {
          counters.failed += 1;
          errorDetails.push({ entryIndex, externalId: rest.externalId, code: leaseLost ? 'LEASE_LOST' : 'NOT_PROCESSED', message: fatalMessage });
        }
      }
      break;
    }
  }

  errorDetails.sort((a, b) => a.entryIndex - b.entryIndex);
  const status: ImportStatus = fatalMessage || succeeded === 0 ? 'ERROR' : counters.failed > 0 ? 'PARTIAL' : 'OK';
  return { status, counters, errorDetails, committedUnits, errorMessage: fatalMessage ?? errorDetails[0]?.message };
}
```

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `pnpm test:unit -- tests/unit/application/kipapp-entry.test.ts && pnpm type-check`
Expected: PASS (10 test); type-check bersih.

- [ ] **Step 5: Commit**

```bash
git add src/application/services/kipapp/kipapp-entry.ts tests/unit/application/kipapp-entry.test.ts
git commit -m "feat(kipapp): runner entri dengan transaksi per unit dan status PARTIAL"
```

---

### Task 4: Resolver graf bersama dengan aturan kepemilikan

**Files:**
- Create: `src/application/services/kipapp/kipapp-resolvers.ts`
- Create: `tests/integration/kipapp/m1-graph.ts` (builder data; seed ditambah di Task 5)
- Test: `tests/integration/kipapp/m1-resolvers.test.ts`

**Interfaces:**
- Consumes: `Tx`, `EntityCounters`, `KipappEntryError`, `record`, `tombstoneError` (Task 3)
- Produces (dari `kipapp-resolvers.ts`):
  - `clipName(value: string): string` (maks 500)
  - `resolvePeriode(tx, entry: { periodeid?: unknown; tahun?: unknown }, c): Promise<PeriodeKinerja>`
  - `resolveOrganisasi(tx, entry: { kodewilayah?: string; unitkerjaid?: string; kodeunitkerja?: string; namaunitkerja?: string }, c): Promise<{ wilayah: Wilayah; unitKerja: UnitKerja }>`
  - `type PegawaiRef = { kipappPegawaiId: string; nip: string; jabatanId?: string | null; gelarDepan?: string | null; gelarBelakang?: string | null }`
  - `resolvePegawai(tx, ref: PegawaiRef, c): Promise<Pegawai>`
  - `upsertTim(tx, input: { kipappTimId: string; name?: string; fallbackName: string; level?: number; unitKerjaId: string; periodeId: string }, c): Promise<Tim>`
  - `upsertAnggotaTim(tx, timId: string, pegawaiId: string, isKetua: boolean, c): Promise<void>`
  - `ensureRkKetuaChain(tx, input: { kipappRkKetuaId: string; name?: string; fallbackName: string; timId: string; periodeId: string; unitKerjaId: string }, c): Promise<RKKetua>`
  - `upsertProyek(tx, input: { kipappProyekId: string; name: string; rkKetuaId: string }, c): Promise<Proyek>`
  - `upsertProyekPic(tx, proyekId: string, pegawaiId: string, isPrimary: boolean, c): Promise<void>`
- Produces (dari `tests/integration/kipapp/m1-graph.ts`): `runPrefix(): string`, `buildM1Graph(prefix?)` → `{ prefix, ids, pegawai, timMatriks, proyek, rkRow, anggotaId }`, `type M1Graph`, `RK_PROYEK_CAPTURE_KEYS`.

- [ ] **Step 1: Buat builder graf sintetis**

Create `tests/integration/kipapp/m1-graph.ts`:

```ts
/**
 * Graf KIPAPP sintetis untuk test M1. Bentuk baris `rk_proyek` meniru capture lokal
 * `/api/v1/rk/proyek` (31 key) tanpa membawa nama/NIP asli — ini bentuk anonimisasinya.
 */

/** Key persis response `/api/v1/rk/proyek` pada capture lokal, urutan sumber. */
export const RK_PROYEK_CAPTURE_KEYS = [
  'periodeid', 'tahun', 'wilayahid', 'kodewilayah', 'namawilayah', 'unitkerjaid', 'kodeunitkerja', 'namaunitkerja',
  'rkketuaid', 'isUsedSasaran', 'isUsedIndikator', 'isused', 'rencanakinerjaketua', 'proyekid', 'namaproyek',
  'timkerjaid', 'namatimkerja', 'pegawaiidketua', 'niplamaketua', 'nipbaruketua', 'namaketua', 'timkerjaidlevel2',
  'namatimkerjalevel2', 'anggotaid', 'pegawaiid', 'niplama', 'nipbaru', 'namapegawai', 'rkproyekid', 'rktimid',
  'rencanakinerja',
] as const;

/** DB kinara_test tidak di-reset antar run, jadi ID sintetis wajib unik per run (9 digit). */
export function runPrefix(): string {
  return `${Date.now() % 10_000_000}`.padStart(7, '0') + `${Math.floor(Math.random() * 90) + 10}`;
}

export function buildM1Graph(prefix = runPrefix()) {
  const nip = (i: number) => `1990${prefix.padStart(10, '0')}${String(i).padStart(4, '0')}`;
  const ids = {
    tim1: `${prefix}11`, tim2: `${prefix}12`,
    rkKetua1: `${prefix}21`, rkKetua2: `${prefix}22`,
    proyek1: `${prefix}31`, proyek2: `${prefix}32`,
  };
  const pegawai = [0, 1, 2].map((i) => ({ pegawaiid: `${prefix}4${i}`, nipbaru: nip(i), nama: `Pegawai Uji ${prefix}-${i}` }));
  const anggotaId = (level: 1 | 2, i: number) => `${prefix}5${level}${i}`;
  const org = { periodeid: 8, tahun: 2026, kodewilayah: '6500', unitkerjaid: '100' };

  const timMatriks = ([1, 2] as const).map((level) => ({
    timkerjaid: level === 1 ? ids.tim1 : ids.tim2,
    namatim: `Tim Uji ${prefix} L${level}`,
    leveltim: level,
    ...org,
    anggota: pegawai.map((p, i) => ({
      ...p,
      isketua: i === level - 1 ? 1 : 0,
      rencanakinerja: i === level - 1
        ? [{ id: `${prefix}6${level}`, rencanakinerja: `RK Ketua Uji ${prefix} ${level}`, rkketuaid: level === 1 ? ids.rkKetua1 : ids.rkKetua2 }]
        : [],
    })),
  }));

  const proyek = ([1, 2] as const).map((level) => ({
    proyekid: level === 1 ? ids.proyek1 : ids.proyek2,
    namaproyek: `Proyek Uji ${prefix} ${level}`,
    rkketuaid: level === 1 ? ids.rkKetua1 : ids.rkKetua2,
    rencanakinerjaketua: `RK Ketua Uji ${prefix} ${level}`,
    timkerjaid: level === 1 ? ids.tim1 : ids.tim2,
    namatim: `Tim Uji ${prefix} L${level}`,
    ...org,
    anggota: pegawai.map((p, i) => ({ anggotaid: anggotaId(level, i), pegawaiid: p.pegawaiid, nipbaru: p.nipbaru, nama: p.nama, isadmin: 0 })),
  }));

  /** Baris `/rk/proyek`; level 2 meniru capture: `rktimid` dan `timkerjaidlevel2` null. */
  function rkRow(o: { rkproyekid: string; pegawai: number; level?: 1 | 2; rencanakinerja?: string }) {
    const level = o.level ?? 1;
    const p = pegawai[o.pegawai];
    const ketua = pegawai[level - 1];
    return {
      periodeid: 8, tahun: 2026, wilayahid: '6500_11', kodewilayah: '6500', namawilayah: 'Kalimantan Utara',
      unitkerjaid: '100', kodeunitkerja: '6500', namaunitkerja: 'BPS Provinsi Kalimantan Utara',
      rkketuaid: level === 1 ? ids.rkKetua1 : ids.rkKetua2, isUsedSasaran: 0, isUsedIndikator: 0, isused: 0,
      rencanakinerjaketua: `RK Ketua Uji ${prefix} ${level}`,
      proyekid: level === 1 ? ids.proyek1 : ids.proyek2, namaproyek: `Proyek Uji ${prefix} ${level}`,
      timkerjaid: level === 1 ? ids.tim1 : ids.tim2, namatimkerja: `Tim Uji ${prefix} L${level}`,
      pegawaiidketua: ketua.pegawaiid, niplamaketua: '', nipbaruketua: ketua.nipbaru, namaketua: ketua.nama,
      timkerjaidlevel2: level === 1 ? ids.tim2 : null, namatimkerjalevel2: level === 1 ? `Tim Uji ${prefix} L2` : null,
      anggotaid: anggotaId(level, o.pegawai), pegawaiid: p.pegawaiid, niplama: '', nipbaru: p.nipbaru, namapegawai: p.nama,
      rkproyekid: o.rkproyekid, rktimid: level === 1 ? `${o.rkproyekid}9` : null,
      rencanakinerja: o.rencanakinerja ?? `RK Anggota ${o.rkproyekid}`,
    };
  }

  return { prefix, ids, pegawai, timMatriks, proyek, rkRow, anggotaId };
}

export type M1Graph = ReturnType<typeof buildM1Graph>;
```

- [ ] **Step 2: Tulis test resolver yang gagal**

Create `tests/integration/kipapp/m1-resolvers.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { emptyEntityCounters } from '@/application/services/kipapp/kipapp-entry';
import { ensureRkKetuaChain, resolvePegawai, resolvePeriode } from '@/application/services/kipapp/kipapp-resolvers';
import { buildM1Graph } from './m1-graph';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const graph = buildM1Graph();
const [linkable, conflicting, tombstoned] = graph.pegawai;

describe('resolver KIPAPP M1', () => {
  beforeAll(async () => {
    await seedMenaraEmployees(prisma, graph.pegawai);
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('menautkan Pegawai Menara lewat NIP tanpa menimpa NIP, role, atau atasan', async () => {
    const before = await prisma.pegawai.findUniqueOrThrow({ where: { nip: linkable.nipbaru } });
    const c = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: linkable.pegawaiid, nip: linkable.nipbaru }, c));
    const after = await prisma.pegawai.findUniqueOrThrow({ where: { nip: linkable.nipbaru } });
    expect(after.kipappPegawaiId).toBe(linkable.pegawaiid);
    expect({ nip: after.nip, role: after.role, atasanId: after.atasanId }).toEqual({ nip: before.nip, role: before.role, atasanId: before.atasanId });
    expect(c.updated).toBe(1);

    const again = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: linkable.pegawaiid, nip: linkable.nipbaru }, again));
    expect(again).toEqual({ inserted: 0, updated: 0, skipped: 1 });
  });

  it('menolak NIP yang sudah tertaut ke ID KIPAPP lain', async () => {
    await prisma.pegawai.update({ where: { nip: conflicting.nipbaru }, data: { kipappPegawaiId: `lain-${graph.prefix}` } });
    await expect(
      prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: conflicting.pegawaiid, nip: conflicting.nipbaru }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'OWNERSHIP_CONFLICT' });
  });

  it('NIP tidak valid atau belum ada di Menara → PEGAWAI_UNRESOLVED', async () => {
    for (const nip of ['123', `1980${graph.prefix.padStart(10, '0')}9999`]) {
      await expect(
        prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: `x${graph.prefix}`, nip }, emptyEntityCounters())),
      ).rejects.toMatchObject({ code: 'PEGAWAI_UNRESOLVED', message: expect.stringMatching(/sync Menara/) });
    }
  });

  it('ID KIPAPP Pegawai soft-deleted → KIPAPP_ID_SOFT_DELETED', async () => {
    await prisma.pegawai.update({ where: { nip: tombstoned.nipbaru }, data: { kipappPegawaiId: tombstoned.pegawaiid, deletedAt: new Date() } });
    await expect(
      prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: tombstoned.pegawaiid, nip: tombstoned.nipbaru }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'KIPAPP_ID_SOFT_DELETED' });
  });

  it('periode: tautan per tahun hanya mengisi anchor, status lokal tidak berubah; anchor lain → konflik', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const kipappPeriodeId = 800_000 + Math.floor(Math.random() * 100_000);
    const local = await prisma.periodeKinerja.create({
      data: { name: `Lokal ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) },
    });
    const c = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePeriode(tx, { periodeid: kipappPeriodeId, tahun: year }, c));
    const linked = await prisma.periodeKinerja.findUniqueOrThrow({ where: { id: local.id } });
    expect(linked).toMatchObject({ kipappPeriodeId, isActive: local.isActive, status: local.status });
    expect(c.updated).toBe(1);

    await expect(
      prisma.$transaction((tx) => resolvePeriode(tx, { periodeid: kipappPeriodeId + 1, tahun: year }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'OWNERSHIP_CONFLICT' });
  });

  it('rantai IKU stub → RK Ketua: buat, segarkan nama, fallback tidak menimpa, induk beda → konflik', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const periode = await prisma.periodeKinerja.create({ data: { name: `RKK ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) } });
    const unit = await prisma.unitKerja.findUniqueOrThrow({ where: { slug: 'kipapp-menara-test' } });
    const tim = await prisma.tim.create({ data: { name: `Tim RKK ${graph.prefix}` } });
    const otherTim = await prisma.tim.create({ data: { name: `Tim lain ${graph.prefix}` } });
    const base = { kipappRkKetuaId: `${graph.prefix}99`, fallbackName: 'fallback', timId: tim.id, periodeId: periode.id, unitKerjaId: unit.id };

    const created = emptyEntityCounters();
    await prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, name: 'Nama A' }, created));
    expect(created.inserted).toBe(2);

    const renamed = emptyEntityCounters();
    const rk = await prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, name: 'Nama B' }, renamed));
    expect(renamed.updated).toBe(2);
    expect(rk.name).toBe('Nama B');

    const fallbackOnly = emptyEntityCounters();
    const kept = await prisma.$transaction((tx) => ensureRkKetuaChain(tx, base, fallbackOnly));
    expect(kept.name).toBe('Nama B');
    expect(fallbackOnly.skipped).toBe(2);

    await expect(
      prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, timId: otherTim.id }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'HIERARCHY_CONFLICT' });
  });
});
```

- [ ] **Step 3: Jalankan test, pastikan gagal**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-resolvers.test.ts`
Expected: FAIL — modul `kipapp-resolvers` tidak ditemukan.

- [ ] **Step 4: Implementasi**

Create `src/application/services/kipapp/kipapp-resolvers.ts`:

```ts
/**
 * Modul: resolver & writer graf KIPAPP bersama (spec M1 §4.1).
 * Semua fungsi berjalan di dalam transaksi entri. Kepemilikan baris ditentukan per
 * entitas lewat anchor ID KIPAPP; kode deterministik hanya kode tampilan. Field lokal
 * (status, description, sortOrder, target) tidak pernah direset saat menyegarkan.
 */

import {
  JenisSatker,
  JenisWilayah,
  type Prisma,
} from '@/infrastructure/database/prisma/generated-client';
import {
  KipappEntryError,
  record,
  tombstoneError,
  type EntityCounters,
  type Tx,
} from '@/application/services/kipapp/kipapp-entry';

const NAME_MAX = 500;

/** Nama mengikuti batas `VarChar(500)` schema. */
export function clipName(value: string): string {
  return value.slice(0, NAME_MAX);
}

function parseIntOr(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === '') return fallback;
  const n = typeof value === 'number' ? value : parseInt(String(value), 10);
  return Number.isFinite(n) ? n : fallback;
}

function hierarchyConflict(message: string): KipappEntryError {
  return new KipappEntryError('HIERARCHY_CONFLICT', `${message}; selesaikan secara eksplisit`);
}

export async function resolvePeriode(tx: Tx, entry: { periodeid?: unknown; tahun?: unknown }, c: EntityCounters) {
  // Default dari importer lama dipertahankan: payload tim_matriks tidak membawa metadata periode.
  const kipappPeriodeId = parseIntOr(entry.periodeid, 8);
  const year = parseIntOr(entry.tahun, new Date().getFullYear());

  const anchored = await tx.periodeKinerja.findUnique({ where: { kipappPeriodeId } });
  if (anchored?.deletedAt) throw tombstoneError('PeriodeKinerja', kipappPeriodeId);
  if (anchored) {
    record(c, 'skipped');
    return anchored;
  }

  const byYear = await tx.periodeKinerja.findFirst({ where: { year, deletedAt: null } });
  if (byYear) {
    if (byYear.kipappPeriodeId !== null) {
      throw new KipappEntryError(
        'OWNERSHIP_CONFLICT',
        `Periode tahun ${year} sudah tertaut ke periode KIPAPP ${byYear.kipappPeriodeId}, bukan ${kipappPeriodeId}`,
      );
    }
    // Crosswalk tahun hanya mengisi anchor; status/isActive periode lokal tidak diubah.
    const linked = await tx.periodeKinerja.update({ where: { id: byYear.id }, data: { kipappPeriodeId } });
    record(c, 'updated');
    return linked;
  }

  const created = await tx.periodeKinerja.create({
    data: {
      name: `Tahun ${year}`,
      year,
      startDate: new Date(`${year}-01-01`),
      endDate: new Date(`${year}-12-31`),
      status: 'AKTIF',
      isActive: true,
      kipappPeriodeId,
    },
  });
  record(c, 'inserted');
  return created;
}

export async function resolveOrganisasi(
  tx: Tx,
  entry: { kodewilayah?: string; unitkerjaid?: string; kodeunitkerja?: string; namaunitkerja?: string },
  c: EntityCounters,
) {
  const kodeBps = entry.kodewilayah ?? '6500';
  let wilayah = await tx.wilayah.findUnique({ where: { kodeBps } });
  if (wilayah?.deletedAt) throw tombstoneError('Wilayah', kodeBps);
  if (!wilayah) {
    wilayah = await tx.wilayah.create({
      data: { kodeBps, nama: 'Kalimantan Utara', jenis: JenisWilayah.PROVINSI, kipappWilayahId: `${kodeBps}_11` },
    });
    record(c, 'inserted');
  } else {
    record(c, 'skipped');
  }

  const kipappUnitKerjaId = entry.unitkerjaid ?? '100';
  const existing = await tx.unitKerja.findUnique({ where: { kipappUnitKerjaId } });
  if (existing?.deletedAt) throw tombstoneError('UnitKerja', kipappUnitKerjaId);
  if (!existing) {
    const code = entry.kodeunitkerja ?? 'BPS-KALTARA';
    const unitKerja = await tx.unitKerja.create({
      data: {
        name: entry.namaunitkerja ?? 'BPS Provinsi Kalimantan Utara',
        code,
        slug: `kipapp-${code.toLowerCase()}`,
        kipappUnitKerjaId,
        kodeBps: code,
        jenisSatker: JenisSatker.PROVINSI,
        wilayahId: wilayah.id,
      },
    });
    record(c, 'inserted');
    return { wilayah, unitKerja };
  }

  if (existing.wilayahId && existing.wilayahId !== wilayah.id) {
    throw hierarchyConflict(`UnitKerja KIPAPP ${kipappUnitKerjaId} sudah tertaut ke wilayah lain`);
  }
  const data: Prisma.UnitKerjaUncheckedUpdateInput = {};
  if (!existing.wilayahId) data.wilayahId = wilayah.id;
  if (entry.namaunitkerja && entry.namaunitkerja !== existing.name) data.name = entry.namaunitkerja;
  if (Object.keys(data).length === 0) {
    record(c, 'skipped');
    return { wilayah, unitKerja: existing };
  }
  const unitKerja = await tx.unitKerja.update({ where: { id: existing.id }, data });
  record(c, 'updated');
  return { wilayah, unitKerja };
}

export type PegawaiRef = {
  kipappPegawaiId: string;
  nip: string;
  jabatanId?: string | null;
  gelarDepan?: string | null;
  gelarBelakang?: string | null;
};

/**
 * Pegawai tidak pernah dibuat oleh KIPAPP: harus sudah ada dari Menara.
 * Pengecualian pengaitan NIP hanya mengisi anchor + field profil KIPAPP terbatas.
 */
export async function resolvePegawai(tx: Tx, ref: PegawaiRef, c: EntityCounters) {
  const anchored = await tx.pegawai.findUnique({ where: { kipappPegawaiId: ref.kipappPegawaiId } });
  if (anchored?.deletedAt) throw tombstoneError('Pegawai', ref.kipappPegawaiId);
  if (anchored) {
    record(c, 'skipped');
    return anchored;
  }

  if (!/^\d{18}$/.test(ref.nip)) {
    throw new KipappEntryError(
      'PEGAWAI_UNRESOLVED',
      `Pegawai KIPAPP ${ref.kipappPegawaiId} belum memiliki NIP Menara yang valid. Jalankan sync Menara lebih dahulu.`,
    );
  }
  const byNip = await tx.pegawai.findFirst({ where: { nip: ref.nip, deletedAt: null } });
  if (!byNip) {
    throw new KipappEntryError(
      'PEGAWAI_UNRESOLVED',
      `NIP ${ref.nip} belum tersedia dari Menara. Jalankan sync Menara lebih dahulu sebelum import KIPAPP.`,
    );
  }
  if (byNip.kipappPegawaiId !== null) {
    throw new KipappEntryError(
      'OWNERSHIP_CONFLICT',
      `Pegawai NIP ${ref.nip} sudah tertaut ke ID KIPAPP ${byNip.kipappPegawaiId}, bukan ${ref.kipappPegawaiId}`,
    );
  }
  // NIP, role, atasan, dan identitas utama Menara sengaja tidak disentuh.
  const linked = await tx.pegawai.update({
    where: { id: byNip.id },
    data: {
      kipappPegawaiId: ref.kipappPegawaiId,
      jabatanId: ref.jabatanId ?? undefined,
      gelarDepan: ref.gelarDepan ?? undefined,
      gelarBelakang: ref.gelarBelakang ?? undefined,
    },
  });
  record(c, 'updated');
  return linked;
}

export async function upsertTim(
  tx: Tx,
  input: { kipappTimId: string; name?: string; fallbackName: string; level?: number; unitKerjaId: string; periodeId: string },
  c: EntityCounters,
) {
  const existing = await tx.tim.findUnique({ where: { kipappTimId: input.kipappTimId } });
  if (existing?.deletedAt) throw tombstoneError('Tim', input.kipappTimId);
  if (!existing) {
    const tim = await tx.tim.create({
      data: {
        name: input.name ?? input.fallbackName,
        kipappTimId: input.kipappTimId,
        kipappLevel: input.level,
        unitKerjaId: input.unitKerjaId,
        periodeId: input.periodeId,
        isActive: true,
      },
    });
    record(c, 'inserted');
    return tim;
  }

  if (
    (existing.unitKerjaId && existing.unitKerjaId !== input.unitKerjaId) ||
    (existing.periodeId && existing.periodeId !== input.periodeId)
  ) {
    throw hierarchyConflict(`Tim KIPAPP ${input.kipappTimId} sudah tertaut ke unit kerja/periode lain`);
  }
  const data: Prisma.TimUncheckedUpdateInput = {};
  if (input.name && input.name !== existing.name) data.name = input.name;
  if (input.level !== undefined && input.level !== existing.kipappLevel) data.kipappLevel = input.level;
  if (!existing.unitKerjaId) data.unitKerjaId = input.unitKerjaId;
  if (!existing.periodeId) data.periodeId = input.periodeId;
  if (Object.keys(data).length === 0) {
    record(c, 'skipped');
    return existing;
  }
  const tim = await tx.tim.update({ where: { id: existing.id }, data });
  record(c, 'updated');
  return tim;
}

/** Keanggotaan yang tidak hadir di payload dipertahankan; hanya flag ketua yang disegarkan. */
export async function upsertAnggotaTim(tx: Tx, timId: string, pegawaiId: string, isKetua: boolean, c: EntityCounters) {
  const existing = await tx.anggotaTim.findFirst({ where: { timId, pegawaiId, deletedAt: null } });
  if (!existing) {
    await tx.anggotaTim.create({ data: { timId, pegawaiId, isKetua } });
    record(c, 'inserted');
    return;
  }
  if (existing.isKetua === isKetua) {
    record(c, 'skipped');
    return;
  }
  await tx.anggotaTim.update({ where: { id: existing.id }, data: { isKetua } });
  record(c, 'updated');
}

/**
 * IKU stub memenuhi FK wajib `RKKetua.ikuId` tanpa melonggarkan schema.
 * Nama fallback hanya dipakai saat create; tidak pernah menimpa nama sumber.
 */
export async function ensureRkKetuaChain(
  tx: Tx,
  input: { kipappRkKetuaId: string; name?: string; fallbackName: string; timId: string; periodeId: string; unitKerjaId: string },
  c: EntityCounters,
) {
  const id = input.kipappRkKetuaId;
  const name = input.name ? clipName(input.name) : undefined;
  const createName = name ?? clipName(input.fallbackName);

  let iku = await tx.iKU.findUnique({ where: { kipappRkKetuaId: id } });
  if (iku?.deletedAt) throw tombstoneError('IKU stub', id);
  if (!iku) {
    iku = await tx.iKU.create({
      data: {
        periodeId: input.periodeId,
        timId: input.timId,
        unitKerjaId: input.unitKerjaId,
        code: `IKU-KIPAPP-${id}`,
        name: createName,
        target: 100,
        kipappRkKetuaId: id,
      },
    });
    record(c, 'inserted');
  } else {
    if (iku.timId && iku.timId !== input.timId) throw hierarchyConflict(`IKU stub RK Ketua KIPAPP ${id} tertaut ke tim lain`);
    if (name && name !== iku.name) {
      iku = await tx.iKU.update({ where: { id: iku.id }, data: { name } });
      record(c, 'updated');
    } else {
      record(c, 'skipped');
    }
  }

  const existing = await tx.rKKetua.findUnique({ where: { kipappRkKetuaId: id } });
  if (existing?.deletedAt) throw tombstoneError('RK Ketua', id);
  if (!existing) {
    const created = await tx.rKKetua.create({
      data: { ikuId: iku.id, timId: input.timId, code: `RKK-${id}`, name: createName, kipappRkKetuaId: id },
    });
    record(c, 'inserted');
    return created;
  }
  if (existing.ikuId !== iku.id || existing.timId !== input.timId) {
    throw hierarchyConflict(`RK Ketua KIPAPP ${id} tertaut ke IKU/tim lain`);
  }
  if (name && name !== existing.name) {
    const updated = await tx.rKKetua.update({ where: { id: existing.id }, data: { name } });
    record(c, 'updated');
    return updated;
  }
  record(c, 'skipped');
  return existing;
}

export async function upsertProyek(tx: Tx, input: { kipappProyekId: string; name: string; rkKetuaId: string }, c: EntityCounters) {
  const name = clipName(input.name);
  const existing = await tx.proyek.findUnique({ where: { kipappProyekId: input.kipappProyekId } });
  if (existing?.deletedAt) throw tombstoneError('Proyek', input.kipappProyekId);
  if (!existing) {
    const created = await tx.proyek.create({
      data: {
        rkKetuaId: input.rkKetuaId,
        code: `PRY-KIPAPP-${input.kipappProyekId}`,
        name,
        kipappProyekId: input.kipappProyekId,
        status: 'BERJALAN',
      },
    });
    record(c, 'inserted');
    return created;
  }
  // Perpindahan induk tidak dilakukan diam-diam: aktivitas dan hak akses ikut terdampak.
  if (existing.rkKetuaId !== input.rkKetuaId) throw hierarchyConflict(`Proyek KIPAPP ${input.kipappProyekId} tertaut ke RK Ketua lain`);
  if (name === existing.name) {
    record(c, 'skipped');
    return existing;
  }
  const updated = await tx.proyek.update({ where: { id: existing.id }, data: { name } });
  record(c, 'updated');
  return updated;
}

/** Field sumber PIC hanya `isPrimary`; `peran`/`catatan` lokal tidak ditimpa. Satu PIC utama per proyek. */
export async function upsertProyekPic(tx: Tx, proyekId: string, pegawaiId: string, isPrimary: boolean, c: EntityCounters) {
  const existing = await tx.proyekPIC.findUnique({ where: { proyekId_pegawaiId: { proyekId, pegawaiId } } });
  if (!existing) {
    await tx.proyekPIC.create({ data: { proyekId, pegawaiId, isPrimary, peran: isPrimary ? 'PIC' : 'Anggota' } });
    record(c, 'inserted');
  } else if (existing.isPrimary !== isPrimary) {
    await tx.proyekPIC.update({ where: { id: existing.id }, data: { isPrimary } });
    record(c, 'updated');
  } else {
    record(c, 'skipped');
  }
  if (isPrimary) {
    const demoted = await tx.proyekPIC.updateMany({
      where: { proyekId, pegawaiId: { not: pegawaiId }, isPrimary: true },
      data: { isPrimary: false },
    });
    c.updated += demoted.count;
  }
}
```

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-resolvers.test.ts && pnpm type-check`
Expected: PASS (6 test); type-check bersih.

- [ ] **Step 6: Commit**

```bash
git add src/application/services/kipapp/kipapp-resolvers.ts tests/integration/kipapp/m1-graph.ts tests/integration/kipapp/m1-resolvers.test.ts
git commit -m "feat(kipapp): resolver graf dengan aturan kepemilikan per entitas"
```

---

### Task 5: Handler scope `tim_matriks` dan `proyek`

**Files:**
- Create: `src/application/services/kipapp/kipapp-scope-tim-matriks.ts`
- Create: `src/application/services/kipapp/kipapp-scope-proyek.ts`
- Modify: `tests/integration/kipapp/m1-graph.ts` (tambah `seedM1Graph`)
- Test: `tests/integration/kipapp/m1-scope-tim-proyek.test.ts`

**Interfaces:**
- Consumes: Task 3 (`KipappScopeHandler`, `singleUnits`, `KipappEntryError`, `runEntries`, `noFence`), Task 4 (resolver), Task 2 (`timMatriksEntrySchema`, `proyekEntrySchema`, `TimMatriksEntry`, `ProyekEntry`)
- Produces:
  - `timMatriksHandler: KipappScopeHandler<TimMatriksEntry, TimMatriksEntry>`, `parseLevel(value: unknown): number | undefined`, `isFlagOn(value: number | boolean | undefined): boolean` (dari `kipapp-scope-tim-matriks.ts`)
  - `proyekHandler: KipappScopeHandler<ProyekEntry, ProyekEntry>` (dari `kipapp-scope-proyek.ts`)
  - `seedM1Graph(prisma: PrismaClient, graph: M1Graph): Promise<void>` (dari `m1-graph.ts`)

- [ ] **Step 1: Tambah `seedM1Graph` ke builder**

Di `tests/integration/kipapp/m1-graph.ts`, tambahkan di atas (setelah komentar modul):

```ts
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { proyekHandler } from '@/application/services/kipapp/kipapp-scope-proyek';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { seedJabatanKipapp } from '../../../prisma/seeds/jabatan-kipapp-mapping';
import { seedWilayahKaltara } from '../../../prisma/seeds/wilayah-kaltara';
import { seedMenaraEmployees } from './seed-menara-employees';
```

dan di akhir file:

```ts
/** Menyiapkan prasyarat rk_proyek sesuai urutan bootstrap: Menara → tim_matriks → proyek. */
export async function seedM1Graph(prisma: PrismaClient, graph: M1Graph): Promise<void> {
  await seedWilayahKaltara(prisma);
  await seedJabatanKipapp(prisma);
  await seedMenaraEmployees(prisma, graph.pegawai);
  const tim = await runEntries(prisma, timMatriksHandler, graph.timMatriks, noFence);
  const proyek = await runEntries(prisma, proyekHandler, graph.proyek, noFence);
  if (tim.status !== 'OK' || proyek.status !== 'OK') {
    throw new Error(`Seed graf M1 gagal: ${JSON.stringify([tim.errorDetails, proyek.errorDetails])}`);
  }
}
```

- [ ] **Step 2: Tulis test yang gagal**

Create `tests/integration/kipapp/m1-scope-tim-proyek.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { proyekHandler } from '@/application/services/kipapp/kipapp-scope-proyek';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { buildM1Graph, seedM1Graph } from './m1-graph';

const prisma = new PrismaClient();
const graph = buildM1Graph();

describe('scope tim_matriks & proyek (M1)', () => {
  beforeAll(async () => { await seedM1Graph(prisma, graph); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('graf awal: Tim berlevel, roster+ketua, RK Ketua, Proyek+PIC, tanpa RKAnggota', async () => {
    const tim1 = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 }, include: { anggota: { where: { deletedAt: null } } } });
    expect(tim1).toMatchObject({ name: `Tim Uji ${graph.prefix} L1`, kipappLevel: 1 });
    expect(tim1.anggota).toHaveLength(3);
    expect(tim1.anggota.filter((a) => a.isKetua)).toHaveLength(1);
    const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: graph.ids.proyek1 }, include: { pics: true, rkAnggota: true, rkKetua: true } });
    expect(proyek.pics).toHaveLength(3);
    expect(proyek.rkAnggota).toHaveLength(0);
    expect(proyek.rkKetua.name).toBe(`RK Ketua Uji ${graph.prefix} 1`);
  });

  it('last-sync-wins: nama & level tim disegarkan, deskripsi lokal tetap; impor identik → skipped', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    await prisma.tim.update({ where: { id: tim.id }, data: { description: 'catatan lokal' } });
    const changed = [{ ...graph.timMatriks[0], namatim: 'Nama Baru', leveltim: 2 }];
    const run = await runEntries(prisma, timMatriksHandler, changed, noFence);
    expect(run.status).toBe('OK');
    expect(run.counters.updated).toBeGreaterThanOrEqual(1);
    expect(await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).toMatchObject({ name: 'Nama Baru', kipappLevel: 2, description: 'catatan lokal' });

    const again = await runEntries(prisma, timMatriksHandler, changed, noFence);
    expect(again.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
  });

  it('pegawai ganda dalam roster satu entri tidak menggagalkan entri', async () => {
    const entry = graph.timMatriks[1];
    const run = await runEntries(prisma, timMatriksHandler, [{ ...entry, anggota: [...entry.anggota, entry.anggota[0]] }], noFence);
    expect(run.status).toBe('OK');
    const tim2 = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim2 }, include: { anggota: { where: { deletedAt: null } } } });
    expect(tim2.anggota).toHaveLength(3);
  });

  it('entri invalid dan entri dengan pegawai tak terselesaikan gagal sendiri; entri lain commit (PARTIAL)', async () => {
    const newTimId = `${graph.prefix}19`;
    const unresolved = { ...graph.timMatriks[0], timkerjaid: newTimId, anggota: [{ pegawaiid: `${graph.prefix}49`, nipbaru: '123', nama: 'Tanpa Menara' }] };
    const run = await runEntries(prisma, timMatriksHandler, [{ namatim: 'tanpa id' }, unresolved, graph.timMatriks[1]], noFence);
    expect(run.status).toBe('PARTIAL');
    expect(run.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[0, 'VALIDATION_ERROR'], [1, 'PEGAWAI_UNRESOLVED']]);
    // Rollback per entri: Tim dari entri gagal tidak tersisa.
    expect(await prisma.tim.findUnique({ where: { kipappTimId: newTimId } })).toBeNull();
  });

  it('proyek: nama RK Ketua disegarkan dari rencanakinerjaketua; induk berbeda → HIERARCHY_CONFLICT', async () => {
    const renamed = [{ ...graph.proyek[0], rencanakinerjaketua: 'RK Ketua Diperbarui' }];
    expect((await runEntries(prisma, proyekHandler, renamed, noFence)).status).toBe('OK');
    const rkKetua = await prisma.rKKetua.findUniqueOrThrow({ where: { kipappRkKetuaId: graph.ids.rkKetua1 } });
    expect(rkKetua.name).toBe('RK Ketua Diperbarui');

    const moved = [{ ...graph.proyek[0], rkketuaid: graph.ids.rkKetua2, timkerjaid: graph.ids.tim2 }];
    const run = await runEntries(prisma, proyekHandler, moved, noFence);
    expect(run.status).toBe('ERROR');
    expect(run.errorDetails[0].code).toBe('HIERARCHY_CONFLICT');
  });

  it('metadata periode dibaca per entri, bukan disalin dari entri pertama', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const kipappPeriodeId = 700_000 + Math.floor(Math.random() * 100_000);
    const run = await runEntries(prisma, timMatriksHandler, [
      { timkerjaid: `${graph.prefix}17`, namatim: 'Tim periode default', periodeid: 8, tahun: 2026 },
      { timkerjaid: `${graph.prefix}18`, namatim: 'Tim periode lain', periodeid: kipappPeriodeId, tahun: year },
    ], noFence);
    expect(run.status).toBe('OK');
    const first = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: `${graph.prefix}17` }, include: { periode: true } });
    const second = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: `${graph.prefix}18` }, include: { periode: true } });
    expect(first.periode?.kipappPeriodeId).toBe(8);
    expect(second.periode).toMatchObject({ kipappPeriodeId, year });
  });

  it('proyek tanpa timkerjaid → PARENT_MISSING', async () => {
    const { timkerjaid: _t, ...noTim } = graph.proyek[1];
    const run = await runEntries(prisma, proyekHandler, [noTim], noFence);
    expect(run.errorDetails[0].code).toBe('PARENT_MISSING');
  });

  it('Tim soft-deleted ditolak tanpa membuat pengganti', async () => {
    const extra = buildM1Graph();
    await seedM1Graph(prisma, extra);
    await prisma.tim.update({ where: { kipappTimId: extra.ids.tim1 }, data: { deletedAt: new Date() } });
    const run = await runEntries(prisma, timMatriksHandler, [extra.timMatriks[0]], noFence);
    expect(run.errorDetails[0].code).toBe('KIPAPP_ID_SOFT_DELETED');
    expect(await prisma.tim.count({ where: { kipappTimId: extra.ids.tim1 } })).toBe(1);
  });
});
```

- [ ] **Step 3: Jalankan test, pastikan gagal**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-scope-tim-proyek.test.ts`
Expected: FAIL — modul `kipapp-scope-tim-matriks` tidak ditemukan.

- [ ] **Step 4: Implementasi handler `tim_matriks`**

Create `src/application/services/kipapp/kipapp-scope-tim-matriks.ts`:

```ts
/**
 * Modul: handler scope `tim_matriks` (respons KIPAPP `/api/v1/timkerja/matriks`).
 * Satu entri = satu Tim beserta roster dan rantai RK Ketua, ditulis dalam satu transaksi.
 */

import {
  timMatriksEntrySchema,
  type TimMatriksEntry,
} from '@/shared/validations/kipapp.validation';
import { singleUnits, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import {
  ensureRkKetuaChain,
  resolveOrganisasi,
  resolvePegawai,
  resolvePeriode,
  upsertAnggotaTim,
  upsertTim,
} from '@/application/services/kipapp/kipapp-resolvers';

export function parseLevel(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function isFlagOn(value: number | boolean | undefined): boolean {
  return value === 1 || value === true;
}

export const timMatriksHandler: KipappScopeHandler<TimMatriksEntry, TimMatriksEntry> = {
  schema: timMatriksEntrySchema,

  async prepareUnits(_prisma, valid) {
    return { units: singleUnits(valid, (entry) => entry.timkerjaid), errors: [] };
  },

  async apply(tx, entry, c) {
    const periode = await resolvePeriode(tx, entry, c);
    const { unitKerja } = await resolveOrganisasi(tx, entry, c);
    const tim = await upsertTim(
      tx,
      {
        kipappTimId: entry.timkerjaid,
        name: entry.namatim,
        fallbackName: entry.namatim,
        level: parseLevel(entry.leveltim),
        unitKerjaId: unitKerja.id,
        periodeId: periode.id,
      },
      c,
    );

    const seenRkKetua = new Set<string>();
    for (const anggota of entry.anggota) {
      const jabatan = anggota.jabatanid
        ? await tx.jabatan.findFirst({ where: { kipappJabatanId: anggota.jabatanid } })
        : null;
      const pegawai = await resolvePegawai(
        tx,
        { kipappPegawaiId: anggota.pegawaiid, nip: anggota.nipbaru || anggota.niplama || '', jabatanId: jabatan?.id },
        c,
      );
      await upsertAnggotaTim(tx, tim.id, pegawai.id, isFlagOn(anggota.isketua), c);

      for (const rk of anggota.rencanakinerja ?? []) {
        if (seenRkKetua.has(rk.rkketuaid)) continue;
        seenRkKetua.add(rk.rkketuaid);
        await ensureRkKetuaChain(
          tx,
          {
            kipappRkKetuaId: rk.rkketuaid,
            name: rk.rencanakinerja,
            fallbackName: rk.rencanakinerja,
            timId: tim.id,
            periodeId: periode.id,
            unitKerjaId: unitKerja.id,
          },
          c,
        );
      }
    }
  },
};
```

- [ ] **Step 5: Implementasi handler `proyek`**

Create `src/application/services/kipapp/kipapp-scope-proyek.ts`:

```ts
/**
 * Modul: handler scope `proyek` (respons KIPAPP `/api/v1/proyek`).
 * Bertanggung jawab atas Proyek + ProyekPIC saja. RKAnggota sengaja tidak dibuat:
 * sumber tunggalnya scope `rk_proyek` dengan granularitas per RK (spec M1 §4.2).
 */

import { proyekEntrySchema, type ProyekEntry } from '@/shared/validations/kipapp.validation';
import { KipappEntryError, singleUnits, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import {
  ensureRkKetuaChain,
  resolveOrganisasi,
  resolvePegawai,
  resolvePeriode,
  upsertProyek,
  upsertProyekPic,
  upsertTim,
} from '@/application/services/kipapp/kipapp-resolvers';
import { isFlagOn } from '@/application/services/kipapp/kipapp-scope-tim-matriks';

export const proyekHandler: KipappScopeHandler<ProyekEntry, ProyekEntry> = {
  schema: proyekEntrySchema,

  async prepareUnits(_prisma, valid) {
    return { units: singleUnits(valid, (entry) => entry.proyekid), errors: [] };
  },

  async apply(tx, entry, c) {
    if (!entry.timkerjaid) {
      throw new KipappEntryError('PARENT_MISSING', `Proyek KIPAPP ${entry.proyekid} tidak membawa timkerjaid; proyek tanpa tim di luar scope M1`);
    }
    const periode = await resolvePeriode(tx, entry, c);
    const { unitKerja } = await resolveOrganisasi(tx, entry, c);
    const tim = await upsertTim(
      tx,
      {
        kipappTimId: entry.timkerjaid,
        name: entry.namatim,
        fallbackName: `Tim ${entry.timkerjaid}`,
        unitKerjaId: unitKerja.id,
        periodeId: periode.id,
      },
      c,
    );
    const rkKetua = await ensureRkKetuaChain(
      tx,
      {
        kipappRkKetuaId: entry.rkketuaid,
        name: entry.rencanakinerjaketua,
        fallbackName: entry.namatim ?? `RK ${entry.rkketuaid}`,
        timId: tim.id,
        periodeId: periode.id,
        unitKerjaId: unitKerja.id,
      },
      c,
    );
    const proyek = await upsertProyek(tx, { kipappProyekId: entry.proyekid, name: entry.namaproyek, rkKetuaId: rkKetua.id }, c);

    for (const anggota of entry.anggota) {
      const pegawai = await resolvePegawai(tx, { kipappPegawaiId: anggota.pegawaiid, nip: anggota.nipbaru || '' }, c);
      await upsertProyekPic(tx, proyek.id, pegawai.id, isFlagOn(anggota.isadmin), c);
    }
  },
};
```

- [ ] **Step 6: Jalankan test, pastikan lulus**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-scope-tim-proyek.test.ts tests/integration/kipapp/m1-resolvers.test.ts && pnpm type-check`
Expected: PASS; type-check bersih.

- [ ] **Step 7: Commit**

```bash
git add src/application/services/kipapp/kipapp-scope-tim-matriks.ts src/application/services/kipapp/kipapp-scope-proyek.ts tests/integration/kipapp/m1-graph.ts tests/integration/kipapp/m1-scope-tim-proyek.test.ts
git commit -m "feat(kipapp): handler tim_matriks dan proyek last-sync-wins per entri"
```

---

### Task 6: Scope `rk_proyek` dan registry scope

**Files:**
- Create: `src/application/services/kipapp/kipapp-rk-anggota.ts`
- Create: `src/application/services/kipapp/kipapp-scope-rk-proyek.ts`
- Create: `src/application/services/kipapp/kipapp-scopes.ts`
- Test: `tests/integration/kipapp/m1-scope-rk-proyek.test.ts`

**Interfaces:**
- Consumes: Task 2 (`rkProyekEntrySchema`, `RkProyekEntry`, `KipappScopeEnum`), Task 3 (`foldDuplicateIds`, `runEntries`, `errorRun`, `Fence`, `EntryRunResult`), Task 4 (`resolvePegawai`, `clipName`), Task 5 (handler).
- Produces:
  - `rkAnggotaCode(rkproyekid: string): string` → `RKA-KIPAPP-{id}`; `upsertRkFromRow(tx: Tx, row: RkProyekEntry, c: EntityCounters): Promise<RKAnggota>` (dari `kipapp-rk-anggota.ts`)
  - `type RkProyekUnit = { rows: RkProyekEntry[]; legacy?: { kipappProyekId: string; kipappPegawaiId: string } }`, `rkProyekHandler: KipappScopeHandler<RkProyekEntry, RkProyekUnit>` (dari `kipapp-scope-rk-proyek.ts`)
  - `runScope(prisma: PrismaClient, scope: string, payload: unknown, fence: Fence): Promise<EntryRunResult>` (dari `kipapp-scopes.ts`)

- [ ] **Step 1: Tulis test yang gagal**

Create `tests/integration/kipapp/m1-scope-rk-proyek.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence } from '@/application/services/kipapp/kipapp-entry';
import { rkAnggotaCode } from '@/application/services/kipapp/kipapp-rk-anggota';
import { runScope } from '@/application/services/kipapp/kipapp-scopes';
import { RK_PROYEK_CAPTURE_KEYS, buildM1Graph, seedM1Graph } from './m1-graph';

const prisma = new PrismaClient();
const graph = buildM1Graph();
const p = graph.prefix;
const rk = (n: number) => `${p}8${String(n).padStart(2, '0')}`;
const run = (payload: unknown) => runScope(prisma, 'rk_proyek', payload, noFence);

describe('scope rk_proyek (M1)', () => {
  beforeAll(async () => { await seedM1Graph(prisma, graph); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('baris sintetis memakai 31 key capture /rk/proyek', () => {
    expect(Object.keys(graph.rkRow({ rkproyekid: rk(0), pegawai: 0 }))).toEqual([...RK_PROYEK_CAPTURE_KEYS]);
  });

  it('dua rkproyekid dengan anggotaid sama → dua RK dan dua association', async () => {
    const result = await run([graph.rkRow({ rkproyekid: rk(1), pegawai: 0 }), graph.rkRow({ rkproyekid: rk(2), pegawai: 0 })]);
    expect(result.status).toBe('OK');
    const links = await prisma.anggotaRKAnggota.findMany({ where: { kipappRkId: { in: [rk(1), rk(2)] } }, include: { rkAnggota: true } });
    expect(links).toHaveLength(2);
    expect(new Set(links.map((l) => l.kipappAnggotaId))).toEqual(new Set([graph.anggotaId(1, 0)]));
    expect(links.map((l) => l.rkAnggota.code).sort()).toEqual([rkAnggotaCode(rk(1)), rkAnggotaCode(rk(2))]);
  });

  it('level 2 dengan rktimid null diterima; impor ulang tanpa duplikasi', async () => {
    const rows = [graph.rkRow({ rkproyekid: rk(3), pegawai: 1, level: 2 }), graph.rkRow({ rkproyekid: rk(4), pegawai: 2, level: 2 })];
    expect((await run(rows)).status).toBe('OK');
    const again = await run(rows);
    expect(again.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappRkId: { in: [rk(3), rk(4)] } } })).toBe(2);
  });

  it('nama RK > 500 karakter dipotong; impor ulang skipped', async () => {
    const row = graph.rkRow({ rkproyekid: rk(5), pegawai: 1, rencanakinerja: 'x'.repeat(600) });
    expect((await run([row])).status).toBe('OK');
    const link = await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: rk(5) }, include: { rkAnggota: true } });
    expect(link.rkAnggota.name).toHaveLength(500);
    expect((await run([row])).counters.updated).toBe(0);
  });

  it('duplikat identik dilipat; duplikat berbeda gagal tanpa write, entri lain lanjut', async () => {
    const same = graph.rkRow({ rkproyekid: rk(6), pegawai: 0 });
    const diffA = graph.rkRow({ rkproyekid: rk(7), pegawai: 0, rencanakinerja: 'A' });
    const diffB = graph.rkRow({ rkproyekid: rk(7), pegawai: 0, rencanakinerja: 'B' });
    const result = await run([same, diffA, same, diffB]);
    expect(result.status).toBe('PARTIAL');
    expect(result.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[1, 'DUPLICATE_ID_CONFLICT'], [3, 'DUPLICATE_ID_CONFLICT']]);
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappRkId: rk(6) } })).toBe(1);
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappRkId: rk(7) } })).toBe(0);
  });

  it('induk hilang atau tidak konsisten gagal terarah', async () => {
    const result = await run([
      { ...graph.rkRow({ rkproyekid: rk(10), pegawai: 0 }), proyekid: `${p}3999` },
      { ...graph.rkRow({ rkproyekid: rk(11), pegawai: 0 }), rkketuaid: graph.ids.rkKetua2 },
      { ...graph.rkRow({ rkproyekid: rk(12), pegawai: 0 }), timkerjaid: graph.ids.tim2 },
      { ...graph.rkRow({ rkproyekid: rk(13), pegawai: 0 }), pegawaiid: `${p}4999`, nipbaru: '1' },
    ]);
    expect(result.status).toBe('ERROR');
    expect(result.errorDetails.map((d) => d.code)).toEqual(['PARENT_MISSING', 'HIERARCHY_CONFLICT', 'HIERARCHY_CONFLICT', 'PEGAWAI_UNRESOLVED']);
    expect(result.errorDetails[0].message).toMatch(/scope tim_matriks lalu proyek/);
  });

  it('RK lokal berkode mirip ingest tidak diambil alih', async () => {
    const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: graph.ids.proyek1 } });
    const local = await prisma.rKAnggota.create({ data: { proyekId: proyek.id, code: rkAnggotaCode(rk(20)), name: 'RK lokal' } });
    const result = await run([graph.rkRow({ rkproyekid: rk(20), pegawai: 0 })]);
    expect(result.errorDetails[0].code).toBe('OWNERSHIP_CONFLICT');
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: local.id } })).toMatchObject({ name: 'RK lokal', deletedAt: null });
  });

  it('anchor RK milik pegawai lain → OWNERSHIP_CONFLICT', async () => {
    expect((await run([graph.rkRow({ rkproyekid: rk(21), pegawai: 0 })])).status).toBe('OK');
    const result = await run([graph.rkRow({ rkproyekid: rk(21), pegawai: 1 })]);
    expect(result.errorDetails[0].code).toBe('OWNERSHIP_CONFLICT');
  });

  it('association soft-deleted → KIPAPP_ID_SOFT_DELETED tanpa RK baru', async () => {
    const row = graph.rkRow({ rkproyekid: rk(22), pegawai: 2 });
    expect((await run([row])).status).toBe('OK');
    await prisma.anggotaRKAnggota.update({ where: { kipappRkId: rk(22) }, data: { deletedAt: new Date() } });
    const result = await run([{ ...row, rencanakinerja: 'versi baru' }]);
    expect(result.errorDetails[0].code).toBe('KIPAPP_ID_SOFT_DELETED');
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(rk(22)) } })).toBe(1);
  });

  it('scope tak dikenal → ERROR tanpa write', async () => {
    const result = await runScope(prisma, 'skp', [{}], noFence);
    expect(result).toMatchObject({ status: 'ERROR', committedUnits: 0 });
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-scope-rk-proyek.test.ts`
Expected: FAIL — modul `kipapp-rk-anggota`/`kipapp-scopes` tidak ditemukan.

- [ ] **Step 3: Implementasi writer RK Anggota**

Create `src/application/services/kipapp/kipapp-rk-anggota.ts`:

```ts
/**
 * Modul: writer RK Anggota dari baris KIPAPP `/rk/proyek` (spec M1 §4.1–§4.2, §4.6).
 * Identitas = `rkproyekid` di `AnggotaRKAnggota.kipappRkId`; kepemilikan RK dibuktikan
 * oleh association aktif itu, bukan oleh kode RK.
 */

import type { RkProyekEntry } from '@/shared/validations/kipapp.validation';
import {
  KipappEntryError,
  record,
  tombstoneError,
  type EntityCounters,
  type Tx,
} from '@/application/services/kipapp/kipapp-entry';
import { clipName, resolvePegawai } from '@/application/services/kipapp/kipapp-resolvers';

export function rkAnggotaCode(rkproyekid: string): string {
  return `RKA-KIPAPP-${rkproyekid}`;
}

/** Memverifikasi induk tersimpan lalu create/refresh satu RK; tidak membuat stub hierarki. */
export async function upsertRkFromRow(tx: Tx, row: RkProyekEntry, c: EntityCounters) {
  const proyek = await tx.proyek.findUnique({
    where: { kipappProyekId: row.proyekid },
    include: { rkKetua: { include: { tim: true } } },
  });
  if (!proyek) {
    throw new KipappEntryError(
      'PARENT_MISSING',
      `Proyek KIPAPP ${row.proyekid} belum diimpor; jalankan scope tim_matriks lalu proyek lebih dahulu`,
    );
  }
  if (proyek.deletedAt || proyek.rkKetua.deletedAt || proyek.rkKetua.tim.deletedAt) {
    throw tombstoneError('Induk RK (Proyek/RK Ketua/Tim) untuk Proyek', row.proyekid);
  }
  if (proyek.rkKetua.kipappRkKetuaId !== row.rkketuaid) {
    throw new KipappEntryError('HIERARCHY_CONFLICT', `Proyek KIPAPP ${row.proyekid} tersimpan di bawah RK Ketua lain, bukan ${row.rkketuaid}`);
  }
  // `timkerjaidlevel2` tidak dipakai sebagai induk: hanya timkerjaid yang wajib cocok.
  if (proyek.rkKetua.tim.kipappTimId !== row.timkerjaid) {
    throw new KipappEntryError('HIERARCHY_CONFLICT', `Proyek KIPAPP ${row.proyekid} tersimpan di bawah tim lain, bukan ${row.timkerjaid}`);
  }

  const pegawai = await resolvePegawai(tx, { kipappPegawaiId: row.pegawaiid, nip: row.nipbaru ?? '' }, c);
  const name = clipName(row.rencanakinerja);

  const association = await tx.anggotaRKAnggota.findUnique({
    where: { kipappRkId: row.rkproyekid },
    include: { rkAnggota: true },
  });
  if (association) {
    if (association.deletedAt || association.rkAnggota.deletedAt) throw tombstoneError('RK Anggota', row.rkproyekid);
    if (association.rkAnggota.proyekId !== proyek.id) {
      throw new KipappEntryError('HIERARCHY_CONFLICT', `RK KIPAPP ${row.rkproyekid} tertaut ke Proyek lain; selesaikan secara eksplisit`);
    }
    if (association.pegawaiId !== pegawai.id) {
      throw new KipappEntryError('OWNERSHIP_CONFLICT', `RK KIPAPP ${row.rkproyekid} sudah tertaut ke pegawai lain`);
    }
    let rkAnggota = association.rkAnggota;
    if (rkAnggota.name !== name) {
      rkAnggota = await tx.rKAnggota.update({ where: { id: rkAnggota.id }, data: { name } });
      record(c, 'updated');
    } else {
      record(c, 'skipped');
    }
    if (association.kipappAnggotaId !== row.anggotaid) {
      await tx.anggotaRKAnggota.update({ where: { id: association.id }, data: { kipappAnggotaId: row.anggotaid } });
      record(c, 'updated');
    } else {
      record(c, 'skipped');
    }
    return rkAnggota;
  }

  const code = rkAnggotaCode(row.rkproyekid);
  const clash = await tx.rKAnggota.findFirst({ where: { proyekId: proyek.id, code, deletedAt: null } });
  if (clash) {
    throw new KipappEntryError('OWNERSHIP_CONFLICT', `RK lokal berkode ${code} sudah ada tanpa tautan KIPAPP; tidak diambil alih`);
  }
  const rkAnggota = await tx.rKAnggota.create({ data: { proyekId: proyek.id, code, name, status: 'DRAFT' } });
  record(c, 'inserted');
  await tx.anggotaRKAnggota.create({
    data: { rkAnggotaId: rkAnggota.id, pegawaiId: pegawai.id, kipappRkId: row.rkproyekid, kipappAnggotaId: row.anggotaid },
  });
  record(c, 'inserted');
  return rkAnggota;
}
```

- [ ] **Step 4: Implementasi handler `rk_proyek` dan registry**

Create `src/application/services/kipapp/kipapp-scope-rk-proyek.ts`:

```ts
/**
 * Modul: handler scope `rk_proyek` (respons KIPAPP `/api/v1/rk/proyek`).
 * Sumber tunggal RKAnggota + AnggotaRKAnggota: satu RK per `rkproyekid` (spec M1 §4.2).
 */

import { rkProyekEntrySchema, type RkProyekEntry } from '@/shared/validations/kipapp.validation';
import { foldDuplicateIds, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import { upsertRkFromRow } from '@/application/services/kipapp/kipapp-rk-anggota';

/** `legacy` terisi bila Proyek×Pegawai masih punya RK kasar importer lama (Task 10). */
export type RkProyekUnit = {
  rows: RkProyekEntry[];
  legacy?: { kipappProyekId: string; kipappPegawaiId: string };
};

export const rkProyekHandler: KipappScopeHandler<RkProyekEntry, RkProyekUnit> = {
  schema: rkProyekEntrySchema,

  async prepareUnits(_prisma, valid) {
    const folded = foldDuplicateIds(valid, (row) => row.rkproyekid);
    return {
      units: folded.units.map((unit) => ({ entries: unit.entries, externalId: unit.externalId, value: { rows: [unit.value] } })),
      errors: folded.errors,
    };
  },

  async apply(tx, unit, c) {
    for (const row of unit.rows) await upsertRkFromRow(tx, row, c);
  },
};
```

Create `src/application/services/kipapp/kipapp-scopes.ts`:

```ts
/**
 * Modul: registry scope impor KIPAPP → handler runner entri.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { KipappScopeEnum } from '@/shared/validations/kipapp.validation';
import { errorRun, runEntries, type EntryRunResult, type Fence } from '@/application/services/kipapp/kipapp-entry';
import { proyekHandler } from '@/application/services/kipapp/kipapp-scope-proyek';
import { rkProyekHandler } from '@/application/services/kipapp/kipapp-scope-rk-proyek';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';

/** Scope berasal dari raw tersimpan (string), jadi divalidasi ulang sebelum dipakai. */
export async function runScope(prisma: PrismaClient, scope: string, payload: unknown, fence: Fence): Promise<EntryRunResult> {
  const parsed = KipappScopeEnum.safeParse(scope);
  if (!parsed.success) return errorRun(`Scope KIPAPP "${scope}" tidak dikenal`);
  switch (parsed.data) {
    case 'tim_matriks':
      return runEntries(prisma, timMatriksHandler, payload, fence);
    case 'proyek':
      return runEntries(prisma, proyekHandler, payload, fence);
    case 'rk_proyek':
      return runEntries(prisma, rkProyekHandler, payload, fence);
  }
}
```

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-scope-rk-proyek.test.ts && pnpm type-check`
Expected: PASS (10 test); type-check bersih.

- [ ] **Step 6: Commit**

```bash
git add src/application/services/kipapp/kipapp-rk-anggota.ts src/application/services/kipapp/kipapp-scope-rk-proyek.ts src/application/services/kipapp/kipapp-scopes.ts tests/integration/kipapp/m1-scope-rk-proyek.test.ts
git commit -m "feat(kipapp): scope rk_proyek satu RKAnggota per rkproyekid"
```

---

### Task 7: Lease & dedup raw payload

**Files:**
- Create: `src/application/services/kipapp/kipapp-raw-lease.ts`
- Test: `tests/integration/kipapp/m1-raw-lease.test.ts`

**Interfaces:**
- Consumes: Task 1 (kolom lease), Task 3 (`KipappLeaseLostError`, `EntryRunResult`, `Fence`, `Tx`)
- Produces (dari `kipapp-raw-lease.ts`):
  - `KIPAPP_LEASE_TTL_MS = 300_000`
  - `type RawLease = { rawPayloadId: string; batchId: string; token: string; scope: string; payload: unknown; reused: boolean }`
  - `type DedupKey = { scope: string; source: string; externalKey: string | null; payloadHash: string }`
  - `acquireForImport(prisma, key: DedupKey & { payload: unknown; createdById?: string }, ttlMs?): Promise<RawLease>` — melempar `ConflictError` bila raw identik sedang diproses
  - `acquireForReprocess(prisma, rawPayloadId: string, ttlMs?): Promise<RawLease | null>` — `null` bila raw tidak ada; `ConflictError` bila sedang diproses
  - `fenceFor(lease: RawLease, ttlMs?): Fence`
  - `finalizeRun(prisma, lease: RawLease, run: EntryRunResult): Promise<void>` — melempar `KipappLeaseLostError` bila token sudah tidak berlaku

- [ ] **Step 1: Tulis test yang gagal**

Create `tests/integration/kipapp/m1-raw-lease.test.ts`:

```ts
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ConflictError } from '@/application/errors/ConflictError';
import { KipappLeaseLostError, type EntryRunResult } from '@/application/services/kipapp/kipapp-entry';
import { acquireForImport, acquireForReprocess, fenceFor, finalizeRun } from '@/application/services/kipapp/kipapp-raw-lease';
import { runPrefix } from './m1-graph';

const prisma = new PrismaClient();
const okRun: EntryRunResult = { status: 'OK', counters: { inserted: 1, updated: 0, skipped: 0, failed: 0 }, errorDetails: [], committedUnits: 1 };
const keyFor = (prefix: string, scope = 'rk_proyek') => ({ scope, source: 'test', externalKey: `lease-${prefix}`, payloadHash: `hash-${prefix}`, payload: [{ n: prefix }] });

describe('lease raw payload KIPAPP', () => {
  afterAll(async () => { await prisma.$disconnect(); });

  it('raw baru PROCESSING; raw identik sedang diproses → Conflict tanpa raw ganda', async () => {
    const key = keyFor(runPrefix());
    const lease = await acquireForImport(prisma, key);
    expect(lease.reused).toBe(false);
    expect(await prisma.kipappRawPayload.findUniqueOrThrow({ where: { id: lease.rawPayloadId } })).toMatchObject({ processStatus: 'PROCESSING', leaseToken: lease.token });

    await expect(acquireForImport(prisma, key)).rejects.toBeInstanceOf(ConflictError);
    expect(await prisma.kipappRawPayload.count({ where: { externalKey: key.externalKey } })).toBe(1);
  });

  it('raw OK dipakai ulang hanya untuk konteks sama; percobaan baru mereset counter & error', async () => {
    const key = keyFor(runPrefix());
    const first = await acquireForImport(prisma, key);
    await finalizeRun(prisma, first, { ...okRun, status: 'PARTIAL', errorDetails: [{ entryIndex: 0, code: 'PARENT_MISSING', message: 'x' }], errorMessage: 'x' });
    await prisma.kipappRawPayload.update({ where: { id: first.rawPayloadId }, data: { processStatus: 'OK' } });

    const reused = await acquireForImport(prisma, key);
    expect(reused).toMatchObject({ reused: true, rawPayloadId: first.rawPayloadId, batchId: first.batchId });
    expect(await prisma.kipappImportBatch.findUniqueOrThrow({ where: { id: first.batchId } })).toMatchObject({
      status: 'RUNNING', inserted: 0, failed: 0, errorMessage: null, errorDetails: null, finishedAt: null,
    });
    await finalizeRun(prisma, reused, okRun);

    const otherScope = await acquireForImport(prisma, { ...key, scope: 'proyek' });
    expect(otherScope.reused).toBe(false);
    expect(otherScope.rawPayloadId).not.toBe(first.rawPayloadId);
  });

  it('lease kedaluwarsa dapat diambil alih; token lama tidak bisa write maupun finalisasi', async () => {
    const stale = await acquireForImport(prisma, keyFor(runPrefix()));
    await prisma.$executeRaw`UPDATE "kipapp_raw_payload" SET "lease_expires_at" = NOW() - INTERVAL '1 second' WHERE "id" = ${stale.rawPayloadId}`;
    const fresh = await acquireForReprocess(prisma, stale.rawPayloadId);
    if (!fresh) throw new Error('lease baru tidak terbentuk');
    expect(fresh.token).not.toBe(stale.token);

    await expect(prisma.$transaction((tx) => fenceFor(stale)(tx))).rejects.toBeInstanceOf(KipappLeaseLostError);
    await expect(finalizeRun(prisma, stale, okRun)).rejects.toBeInstanceOf(KipappLeaseLostError);
    expect((await prisma.kipappImportBatch.findUniqueOrThrow({ where: { id: stale.batchId } })).status).toBe('RUNNING');

    await prisma.$transaction((tx) => fenceFor(fresh)(tx));
    await finalizeRun(prisma, fresh, okRun);
    expect(await prisma.kipappRawPayload.findUniqueOrThrow({ where: { id: stale.rawPayloadId } })).toMatchObject({ processStatus: 'OK', leaseToken: null });
  });

  it('reprocess raw yang tidak ada → null', async () => {
    expect(await acquireForReprocess(prisma, '00000000-0000-0000-0000-000000000000')).toBeNull();
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-raw-lease.test.ts`
Expected: FAIL — modul `kipapp-raw-lease` tidak ditemukan.

- [ ] **Step 3: Implementasi**

Create `src/application/services/kipapp/kipapp-raw-lease.ts`:

```ts
/**
 * Modul: lease & dedup raw payload KIPAPP (spec M1 §4.4).
 * Token lease berfungsi sebagai fencing (pola `PrismaMenaraSyncLeaseRepository`):
 * setiap transaksi entri memverifikasi token di transaksi yang sama, sehingga worker
 * kedaluwarsa tidak dapat commit. Waktu lease memakai jam database (NOW()).
 */

import { randomUUID } from 'node:crypto';
import { Prisma, type PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ConflictError } from '@/application/errors/ConflictError';
import {
  KipappLeaseLostError,
  type EntryRunResult,
  type Fence,
  type Tx,
} from '@/application/services/kipapp/kipapp-entry';

export const KIPAPP_LEASE_TTL_MS = 5 * 60_000;

export type RawLease = {
  rawPayloadId: string;
  batchId: string;
  token: string;
  scope: string;
  payload: unknown;
  reused: boolean;
};

export type DedupKey = { scope: string; source: string; externalKey: string | null; payloadHash: string };

async function claimRaw(tx: Tx, rawPayloadId: string, ttlMs: number): Promise<string> {
  const token = randomUUID();
  const claimed = await tx.$executeRaw`
    UPDATE "kipapp_raw_payload"
    SET "process_status" = 'PROCESSING', "lease_token" = ${token},
        "lease_expires_at" = NOW() + (${ttlMs} * INTERVAL '1 millisecond'),
        "processed_at" = NULL, "error_message" = NULL
    WHERE "id" = ${rawPayloadId} AND ("lease_expires_at" IS NULL OR "lease_expires_at" <= NOW())
  `;
  if (claimed !== 1) {
    throw new ConflictError('Raw payload KIPAPP sedang diproses; coba lagi setelah selesai', { rawPayloadId });
  }
  return token;
}

/** Counter/status mewakili percobaan terakhir; metadata penerimaan (startedAt, createdById) tetap. */
async function resetBatchAttempt(tx: Tx, batchId: string): Promise<void> {
  await tx.kipappImportBatch.update({
    where: { id: batchId },
    data: {
      status: 'RUNNING', finishedAt: null, inserted: 0, updated: 0, skipped: 0, failed: 0,
      errorMessage: null, errorDetails: Prisma.DbNull,
    },
  });
}

/**
 * Reuse raw sukses untuk konteks (scope, source, externalKey, hash) yang sama, atau buat raw baru.
 * Raw yang dipakai ulang tetap dievaluasi ulang terhadap state saat ini oleh pemanggil.
 */
export async function acquireForImport(
  prisma: PrismaClient,
  key: DedupKey & { payload: unknown; createdById?: string },
  ttlMs = KIPAPP_LEASE_TTL_MS,
): Promise<RawLease> {
  return prisma.$transaction(async (tx) => {
    // Serialisasi per kunci dedup: request identik bersamaan menunggu di sini, bukan membuat raw ganda.
    const lockKey = JSON.stringify([key.scope, key.source, key.externalKey, key.payloadHash]);
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}::text, 0))`;

    const existing = await tx.kipappRawPayload.findFirst({
      where: {
        scope: key.scope,
        externalKey: key.externalKey,
        payloadHash: key.payloadHash,
        processStatus: { in: ['OK', 'PROCESSING'] },
        batch: { source: key.source },
      },
      orderBy: { receivedAt: 'desc' },
    });
    if (existing) {
      const token = await claimRaw(tx, existing.id, ttlMs);
      await resetBatchAttempt(tx, existing.batchId);
      return { rawPayloadId: existing.id, batchId: existing.batchId, token, scope: existing.scope, payload: existing.payload, reused: true };
    }

    const batch = await tx.kipappImportBatch.create({
      data: { source: key.source, scope: key.scope, startedAt: new Date(), status: 'RUNNING', rawCount: 1, createdById: key.createdById },
    });
    const raw = await tx.kipappRawPayload.create({
      data: {
        batchId: batch.id,
        scope: key.scope,
        externalKey: key.externalKey,
        payload: key.payload as Prisma.InputJsonValue,
        payloadHash: key.payloadHash,
        receivedAt: new Date(),
        processStatus: 'PROCESSING',
      },
    });
    const token = await claimRaw(tx, raw.id, ttlMs);
    return { rawPayloadId: raw.id, batchId: batch.id, token, scope: key.scope, payload: key.payload, reused: false };
  });
}

/** Reprocess eksplisit memakai raw apa pun statusnya (termasuk PARTIAL/ERROR). */
export async function acquireForReprocess(
  prisma: PrismaClient,
  rawPayloadId: string,
  ttlMs = KIPAPP_LEASE_TTL_MS,
): Promise<RawLease | null> {
  return prisma.$transaction(async (tx) => {
    const raw = await tx.kipappRawPayload.findUnique({ where: { id: rawPayloadId } });
    if (!raw) return null;
    const token = await claimRaw(tx, raw.id, ttlMs);
    await resetBatchAttempt(tx, raw.batchId);
    return { rawPayloadId: raw.id, batchId: raw.batchId, token, scope: raw.scope, payload: raw.payload, reused: true };
  });
}

/** Memverifikasi dan memperpanjang lease di dalam transaksi entri (sekaligus mengunci baris raw). */
export function fenceFor(lease: RawLease, ttlMs = KIPAPP_LEASE_TTL_MS): Fence {
  return async (tx) => {
    const renewed = await tx.$executeRaw`
      UPDATE "kipapp_raw_payload"
      SET "lease_expires_at" = NOW() + (${ttlMs} * INTERVAL '1 millisecond')
      WHERE "id" = ${lease.rawPayloadId} AND "lease_token" = ${lease.token} AND "lease_expires_at" > NOW()
    `;
    if (renewed !== 1) throw new KipappLeaseLostError();
  };
}

/** Raw dan batch difinalisasi bersama; hanya pemegang token yang boleh menulis hasil. */
export async function finalizeRun(prisma: PrismaClient, lease: RawLease, run: EntryRunResult): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const errorMessage = run.errorMessage ?? null;
    const released = await tx.$executeRaw`
      UPDATE "kipapp_raw_payload"
      SET "process_status" = ${run.status}, "processed_at" = NOW(), "error_message" = ${errorMessage},
          "lease_token" = NULL, "lease_expires_at" = NULL
      WHERE "id" = ${lease.rawPayloadId} AND "lease_token" = ${lease.token}
    `;
    if (released !== 1) throw new KipappLeaseLostError();
    await tx.kipappImportBatch.update({
      where: { id: lease.batchId },
      data: {
        status: run.status,
        finishedAt: new Date(),
        inserted: run.counters.inserted,
        updated: run.counters.updated,
        skipped: run.counters.skipped,
        failed: run.counters.failed,
        errorMessage,
        errorDetails: run.errorDetails.length > 0 ? (run.errorDetails as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
      },
    });
  });
}
```

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-raw-lease.test.ts && pnpm type-check`
Expected: PASS (4 test); type-check bersih.

- [ ] **Step 5: Commit**

```bash
git add src/application/services/kipapp/kipapp-raw-lease.ts tests/integration/kipapp/m1-raw-lease.test.ts
git commit -m "feat(kipapp): lease fencing dan dedup kontekstual raw payload"
```

---

### Task 8: Service orkestrasi import/reprocess

**Files:**
- Rewrite: `src/application/services/kipapp/kipapp-import-service.ts`
- Modify: `tests/integration/kipapp/import-tim-matriks.test.ts`, `tests/integration/kipapp/import-proyek.test.ts`
- Test: `tests/integration/kipapp/m1-import-service.test.ts`, `tests/unit/application/kipapp-import-service.test.ts`

**Interfaces:**
- Consumes: Task 6 (`runScope`), Task 7 (lease), Task 3 (types), `hashKipappPayload`
- Produces (dari `kipapp-import-service.ts`):
  - `type ImportResult = { batchId: string; rawPayloadId: string; status: ImportStatus; counters: ImportCounters; errorMessage?: string; errorDetails: EntryErrorDetail[]; reused: boolean }`
  - `type KipappImportDeps = { prisma: PrismaClient; invalidateCaches: () => Promise<void>; leaseTtlMs?: number }`
  - `type KipappImportInput = { scope: KipappScope; source: string; payload: unknown[]; externalKey?: string; createdById?: string }`
  - `createKipappImportService(deps): { importPayload(input: KipappImportInput): Promise<ImportResult>; reprocess(rawPayloadId: string): Promise<ImportResult> }`, `type KipappImportService`
  - Fungsi lama `importKipappPayload`, `reprocessKipappRawPayload`, `transformTimMatriks`, `transformProyek` **dihapus** (pemanggilnya: dua route di Task 9 dan dua test di task ini).

- [ ] **Step 1: Tulis test service yang gagal**

Create `tests/integration/kipapp/m1-import-service.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ConflictError } from '@/application/errors/ConflictError';
import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';
import { rkAnggotaCode } from '@/application/services/kipapp/kipapp-rk-anggota';
import { buildM1Graph, seedM1Graph } from './m1-graph';

const prisma = new PrismaClient();
const graph = buildM1Graph();
const p = graph.prefix;
const rk = (n: number) => `${p}7${String(n).padStart(2, '0')}`;
const invalidateCaches = vi.fn(async () => undefined);
const service = createKipappImportService({ prisma, invalidateCaches });
const rkName = async (id: string) =>
  (await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: id }, include: { rkAnggota: true } })).rkAnggota;

describe('service impor KIPAPP (M1)', () => {
  beforeAll(async () => { await seedM1Graph(prisma, graph); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('A → B → A berakhir pada A; impor A terakhir memakai ulang raw dan tetap mengevaluasi state', async () => {
    const payloadA = [graph.rkRow({ rkproyekid: rk(1), pegawai: 0, rencanakinerja: 'Nama A' })];
    const payloadB = [graph.rkRow({ rkproyekid: rk(1), pegawai: 0, rencanakinerja: 'Nama B' })];
    const input = { scope: 'rk_proyek' as const, source: 'test', externalKey: `aba-${p}` };
    const first = await service.importPayload({ ...input, payload: payloadA });
    await service.importPayload({ ...input, payload: payloadB });
    expect((await rkName(rk(1))).name).toBe('Nama B');

    const third = await service.importPayload({ ...input, payload: payloadA });
    expect(third).toMatchObject({ status: 'OK', reused: true, rawPayloadId: first.rawPayloadId });
    expect(third.counters.updated).toBeGreaterThanOrEqual(1);
    expect((await rkName(rk(1))).name).toBe('Nama A');
  });

  it('impor ulang memulihkan field sumber yang diedit lokal dan menjaga field lokal', async () => {
    const payload = [graph.rkRow({ rkproyekid: rk(2), pegawai: 1, rencanakinerja: 'Nama Sumber' })];
    const input = { scope: 'rk_proyek' as const, source: 'test', externalKey: `local-${p}`, payload };
    await service.importPayload(input);
    const rkRow = await rkName(rk(2));
    await prisma.rKAnggota.update({ where: { id: rkRow.id }, data: { name: 'Diubah lokal', description: 'catatan lokal' } });
    await service.importPayload(input);
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: rkRow.id } })).toMatchObject({ name: 'Nama Sumber', description: 'catatan lokal' });
  });

  it('urutan properti berbeda → raw baru, tanpa entitas ganda', async () => {
    const row = graph.rkRow({ rkproyekid: rk(3), pegawai: 2 });
    const input = { scope: 'rk_proyek' as const, source: 'test', externalKey: `order-${p}` };
    const first = await service.importPayload({ ...input, payload: [row] });
    const reordered = await service.importPayload({ ...input, payload: [Object.fromEntries(Object.entries(row).reverse())] });
    expect(reordered.reused).toBe(false);
    expect(reordered.rawPayloadId).not.toBe(first.rawPayloadId);
    expect(reordered.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(rk(3)) } })).toBe(1);
  });

  it('response sama dengan batch yang dipersist; PARTIAL lalu reprocess setelah prasyarat ada → OK dan error lama hilang', async () => {
    const late = buildM1Graph();
    const payload = [graph.rkRow({ rkproyekid: rk(4), pegawai: 0 }), late.rkRow({ rkproyekid: `${late.prefix}701`, pegawai: 0 })];
    const partial = await service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `partial-${p}`, payload });
    expect(partial.status).toBe('PARTIAL');
    expect(partial.errorDetails).toEqual([expect.objectContaining({ entryIndex: 1, code: 'PARENT_MISSING' })]);
    const batch = await prisma.kipappImportBatch.findUniqueOrThrow({ where: { id: partial.batchId } });
    expect({ inserted: batch.inserted, updated: batch.updated, skipped: batch.skipped, failed: batch.failed }).toEqual(partial.counters);

    await seedM1Graph(prisma, late);
    const retried = await service.reprocess(partial.rawPayloadId);
    expect(retried.status).toBe('OK');
    expect(await prisma.kipappImportBatch.findUniqueOrThrow({ where: { id: partial.batchId } })).toMatchObject({
      status: 'OK', failed: 0, errorMessage: null, errorDetails: null,
    });
  });

  it('reprocess raw yang payload-nya bukan array → ERROR dan lease dilepas', async () => {
    const batch = await prisma.kipappImportBatch.create({ data: { source: 'test', scope: 'rk_proyek', startedAt: new Date(), status: 'ERROR' } });
    const raw = await prisma.kipappRawPayload.create({
      data: { batchId: batch.id, scope: 'rk_proyek', payload: { bukan: 'array' }, payloadHash: `bad-${p}`, receivedAt: new Date(), processStatus: 'ERROR' },
    });
    const first = await service.reprocess(raw.id);
    expect(first).toMatchObject({ status: 'ERROR', errorMessage: expect.stringMatching(/array/) });
    const second = await service.reprocess(raw.id);
    expect(second.status).toBe('ERROR');
    expect(await prisma.kipappRawPayload.findUniqueOrThrow({ where: { id: raw.id } })).toMatchObject({ leaseToken: null, processStatus: 'ERROR' });
  });

  it('reprocess raw tidak ada → ERROR "Raw payload not found"', async () => {
    expect(await service.reprocess('00000000-0000-0000-0000-000000000000')).toMatchObject({ status: 'ERROR', errorMessage: 'Raw payload not found' });
  });

  it('invalidasi cache hanya bila ada write yang commit', async () => {
    invalidateCaches.mockClear();
    const failing = [{ ...graph.rkRow({ rkproyekid: rk(5), pegawai: 0 }), proyekid: `${p}3998` }];
    const failed = await service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `inv-fail-${p}`, payload: failing });
    expect(failed.status).toBe('ERROR');
    expect(invalidateCaches).not.toHaveBeenCalled();

    await service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `inv-ok-${p}`, payload: [graph.rkRow({ rkproyekid: rk(6), pegawai: 0 })] });
    expect(invalidateCaches).toHaveBeenCalledTimes(1);
  });

  it('impor ulang ID yang association-nya soft-deleted ditolak tanpa duplikasi atau restore', async () => {
    const row = graph.rkRow({ rkproyekid: rk(7), pegawai: 1 });
    const imported = await service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `tomb-${p}`, payload: [row] });
    await prisma.anggotaRKAnggota.update({ where: { kipappRkId: rk(7) }, data: { deletedAt: new Date() } });
    const retried = await service.reprocess(imported.rawPayloadId);
    expect(retried.errorDetails[0]).toMatchObject({ code: 'KIPAPP_ID_SOFT_DELETED' });
    expect(await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: rk(7) } })).toMatchObject({ deletedAt: expect.any(Date) });
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(rk(7)) } })).toBe(1);
  });

  it('dua impor identik bersamaan tidak menggandakan raw maupun entitas', async () => {
    const input = { scope: 'rk_proyek' as const, source: 'test', externalKey: `race-${p}`, payload: [graph.rkRow({ rkproyekid: rk(8), pegawai: 2 })] };
    const results = await Promise.allSettled([service.importPayload(input), service.importPayload(input)]);
    const rejected = results.filter((r) => r.status === 'rejected');
    for (const r of rejected) expect((r as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
    expect(rejected.length).toBeLessThanOrEqual(1);
    expect(await prisma.kipappRawPayload.count({ where: { externalKey: input.externalKey } })).toBe(1);
    expect(await prisma.rKAnggota.count({ where: { code: rkAnggotaCode(rk(8)) } })).toBe(1);
  });
});
```

- [ ] **Step 2: Tulis test unit jalur gagal finalisasi**

Jalur ini sulit dipicu di DB nyata, jadi dikunci dengan mock modul. Create `tests/unit/application/kipapp-import-service.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KipappLeaseLostError, type EntryRunResult } from '@/application/services/kipapp/kipapp-entry';

const mocks = vi.hoisted(() => ({ runScope: vi.fn(), finalizeRun: vi.fn(), acquireForImport: vi.fn() }));
vi.mock('@/application/services/kipapp/kipapp-scopes', () => ({ runScope: mocks.runScope }));
vi.mock('@/application/services/kipapp/kipapp-raw-lease', () => ({
  KIPAPP_LEASE_TTL_MS: 1000,
  acquireForImport: mocks.acquireForImport,
  acquireForReprocess: vi.fn(),
  fenceFor: () => async () => undefined,
  finalizeRun: mocks.finalizeRun,
}));

import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';

const lease = { rawPayloadId: 'r', batchId: 'b', token: 't', scope: 'rk_proyek', payload: [{}], reused: false };
const committed: EntryRunResult = {
  status: 'PARTIAL',
  counters: { inserted: 1, updated: 0, skipped: 0, failed: 1 },
  errorDetails: [{ entryIndex: 1, code: 'PARENT_MISSING', message: 'induk' }],
  committedUnits: 1,
  errorMessage: 'induk',
};
const input = { scope: 'rk_proyek' as const, source: 'test', payload: [{}] };

describe('service impor KIPAPP — jalur gagal finalisasi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.acquireForImport.mockResolvedValue(lease);
    mocks.runScope.mockResolvedValue(committed);
  });

  it('finalisasi gagal: cache tetap diinvalidasi, hasil ERROR, finalisasi ERROR dicoba', async () => {
    mocks.finalizeRun.mockRejectedValueOnce(new Error('db mati')).mockResolvedValueOnce(undefined);
    const invalidateCaches = vi.fn(async () => undefined);
    const result = await createKipappImportService({ prisma: {} as never, invalidateCaches }).importPayload(input);
    expect(result).toMatchObject({ status: 'ERROR', errorMessage: 'db mati', counters: { inserted: 1 } });
    expect(invalidateCaches).toHaveBeenCalledTimes(1);
    expect(mocks.finalizeRun).toHaveBeenCalledTimes(2);
    expect(mocks.finalizeRun.mock.calls[1][2]).toMatchObject({ status: 'ERROR' });
  });

  it('lease hilang saat finalisasi: tidak menulis ulang hasil, cache tetap diinvalidasi', async () => {
    mocks.finalizeRun.mockRejectedValueOnce(new KipappLeaseLostError());
    const invalidateCaches = vi.fn(async () => undefined);
    const result = await createKipappImportService({ prisma: {} as never, invalidateCaches }).importPayload(input);
    expect(result.status).toBe('ERROR');
    expect(mocks.finalizeRun).toHaveBeenCalledTimes(1);
    expect(invalidateCaches).toHaveBeenCalledTimes(1);
  });

  it('tanpa commit: cache tidak diinvalidasi', async () => {
    mocks.runScope.mockResolvedValueOnce({ ...committed, status: 'ERROR', committedUnits: 0 });
    mocks.finalizeRun.mockResolvedValueOnce(undefined);
    const invalidateCaches = vi.fn(async () => undefined);
    await createKipappImportService({ prisma: {} as never, invalidateCaches }).importPayload(input);
    expect(invalidateCaches).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Jalankan test, pastikan gagal**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-import-service.test.ts && pnpm test:unit -- tests/unit/application/kipapp-import-service.test.ts`
Expected: FAIL — `createKipappImportService` tidak diekspor.

- [ ] **Step 4: Tulis ulang service**

Ganti seluruh isi `src/application/services/kipapp/kipapp-import-service.ts` dengan:

```ts
/**
 * Modul: kipapp-import-service.ts
 * Tanggung jawab: orkestrasi impor & reprocess payload KIPAPP (spec M1 §4.4–§5):
 * dedup/lease raw → runner entri per scope → finalisasi raw+batch → invalidasi cache.
 * Satu raw tidak pernah diproses bersamaan; hasil hanya ditulis pemegang lease.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { KipappScope } from '@/shared/validations/kipapp.validation';
import { hashKipappPayload } from '@/application/services/kipapp/kipapp-hash';
import {
  KipappLeaseLostError,
  errorRun,
  type EntryErrorDetail,
  type EntryRunResult,
  type ImportCounters,
  type ImportStatus,
} from '@/application/services/kipapp/kipapp-entry';
import {
  KIPAPP_LEASE_TTL_MS,
  acquireForImport,
  acquireForReprocess,
  fenceFor,
  finalizeRun,
  type RawLease,
} from '@/application/services/kipapp/kipapp-raw-lease';
import { runScope } from '@/application/services/kipapp/kipapp-scopes';

export type { ImportCounters } from '@/application/services/kipapp/kipapp-entry';

export type ImportResult = {
  batchId: string;
  rawPayloadId: string;
  status: ImportStatus;
  counters: ImportCounters;
  errorMessage?: string;
  errorDetails: EntryErrorDetail[];
  /** true bila raw yang sudah ada dipakai ulang (dedup sukses atau reprocess). */
  reused: boolean;
};

export type KipappImportDeps = {
  prisma: PrismaClient;
  invalidateCaches: () => Promise<void>;
  leaseTtlMs?: number;
};

export type KipappImportInput = {
  scope: KipappScope;
  source: string;
  payload: unknown[];
  externalKey?: string;
  createdById?: string;
};

function toResult(lease: RawLease, run: EntryRunResult): ImportResult {
  return {
    batchId: lease.batchId,
    rawPayloadId: lease.rawPayloadId,
    status: run.status,
    counters: run.counters,
    errorMessage: run.errorMessage,
    errorDetails: run.errorDetails,
    reused: lease.reused,
  };
}

/**
 * Membuat service impor KIPAPP. Konflik lease (raw sedang diproses) dilempar sebagai
 * `ConflictError` agar route memetakan ke 409.
 */
export function createKipappImportService(deps: KipappImportDeps) {
  const ttlMs = deps.leaseTtlMs ?? KIPAPP_LEASE_TTL_MS;

  async function processLease(lease: RawLease): Promise<ImportResult> {
    let run: EntryRunResult | undefined;
    try {
      run = await runScope(deps.prisma, lease.scope, lease.payload, fenceFor(lease, ttlMs));
      await finalizeRun(deps.prisma, lease, run);
      return toResult(lease, run);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Pemrosesan KIPAPP gagal';
      const failed: EntryRunResult = { ...(run ?? errorRun(message)), status: 'ERROR', errorMessage: message };
      if (!(error instanceof KipappLeaseLostError)) {
        try {
          await finalizeRun(deps.prisma, lease, failed);
        } catch {
          // Lease hilang atau DB tidak tersedia: raw tetap PROCESSING sampai lease kedaluwarsa, lalu dapat di-reprocess.
        }
      }
      // Lease hilang berarti worker lain memiliki raw ini; hasil percobaan ini sengaja tidak dipersist.
      return toResult(lease, failed);
    } finally {
      // Invalidasi tetap berjalan walau finalisasi gagal, selama ada write entri yang sudah commit.
      if (run && run.committedUnits > 0) await deps.invalidateCaches();
    }
  }

  return {
    async importPayload(input: KipappImportInput): Promise<ImportResult> {
      const lease = await acquireForImport(
        deps.prisma,
        {
          scope: input.scope,
          source: input.source,
          externalKey: input.externalKey ?? null,
          payloadHash: hashKipappPayload(input.payload),
          payload: input.payload,
          createdById: input.createdById,
        },
        ttlMs,
      );
      return processLease(lease);
    },

    async reprocess(rawPayloadId: string): Promise<ImportResult> {
      const lease = await acquireForReprocess(deps.prisma, rawPayloadId, ttlMs);
      if (!lease) {
        // Kontrak lama dipertahankan: raw tidak ada → hasil ERROR (route membalas 400).
        return {
          batchId: '',
          rawPayloadId,
          status: 'ERROR',
          counters: { inserted: 0, updated: 0, skipped: 0, failed: 1 },
          errorMessage: 'Raw payload not found',
          errorDetails: [],
          reused: false,
        };
      }
      return processLease(lease);
    },
  };
}

export type KipappImportService = ReturnType<typeof createKipappImportService>;
```

- [ ] **Step 5: Migrasikan dua test lama**

Di `tests/integration/kipapp/import-tim-matriks.test.ts`:
- Ganti import `importKipappPayload` menjadi:

```ts
import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';
```

- Tambahkan setelah `const prisma = new PrismaClient();`:

```ts
const service = createKipappImportService({ prisma, invalidateCaches: async () => undefined });
```

- Ganti kedua panggilan `importKipappPayload(prisma, {` menjadi `service.importPayload({`.
- Ganti assertion duplikat terakhir:

```ts
    expect(duplicate.counters.skipped).toBeGreaterThanOrEqual(1);
```

menjadi

```ts
    // Raw identik dipakai ulang dan dievaluasi ulang: tidak ada baris baru.
    expect(duplicate).toMatchObject({ reused: true, rawPayloadId: result.rawPayloadId });
    expect(duplicate.counters.inserted).toBe(0);
```

Di `tests/integration/kipapp/import-proyek.test.ts`:
- Lakukan penggantian import dan `service` yang sama, lalu ganti kedua panggilan `importKipappPayload(prisma, {` menjadi `service.importPayload({`.
- Ganti judul dan isi test pertama (scope `proyek` tidak lagi membuat RKAnggota):

```ts
  it('imports proyek sample and creates proyek + PIC without RKAnggota', async () => {
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    const proyekBefore = await prisma.proyek.findFirst({ where: { kipappProyekId: '398951', deletedAt: null } });
    const rkBefore = proyekBefore ? await prisma.rKAnggota.count({ where: { proyekId: proyekBefore.id } }) : 0;
    const result = await service.importPayload({
      scope: 'proyek',
      source: 'test',
      payload,
      externalKey: 'proyek-sample',
    });

    expect(result.status).toBe('OK');
    expect(result.counters.inserted + result.counters.updated + result.counters.skipped).toBeGreaterThan(0);

    const proyek = await prisma.proyek.findFirst({
      where: { kipappProyekId: '398951', deletedAt: null },
      include: { pics: true },
    });
    expect(proyek).toBeTruthy();
    expect(proyek!.pics.length).toBeGreaterThan(0);
    // Sumber tunggal RKAnggota adalah scope rk_proyek.
    expect(await prisma.rKAnggota.count({ where: { proyekId: proyek!.id } })).toBe(rkBefore);

    const tim = await prisma.tim.findFirst({ where: { kipappTimId: '61270', deletedAt: null } });
    expect(tim).toBeTruthy();
    const bound = await prisma.pegawai.findFirst({ where: { kipappPegawaiId: '78301' } });
    expect(bound).toMatchObject({ nip: '199703162019121001', menaraPegawaiId: 'test-menara-199703162019121001' });
  });
```

- Ganti test kedua menjadi PARTIAL per entri:

```ts
  it('fails only the entry whose NIP is absent from Menara, with sync guidance', async () => {
    const payload = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    payload[0].anggota = [{ ...payload[0].anggota[0], pegawaiid: 'missing-menara-test', nipbaru: '198001012000011999' }];
    const result = await service.importPayload({ scope: 'proyek', source: 'test', payload, externalKey: 'missing-menara-test' });
    expect(result.status).toBe('PARTIAL');
    expect(result.errorDetails).toEqual([expect.objectContaining({ entryIndex: 0, code: 'PEGAWAI_UNRESOLVED' })]);
    expect(result.errorMessage).toMatch(/belum tersedia dari Menara.*sync Menara/i);
  });
```

- [ ] **Step 6: Jalankan test, pastikan lulus**

Run: `pnpm exec vitest run tests/integration/kipapp && pnpm test:unit -- tests/unit/application/kipapp-import-service.test.ts && pnpm type-check`
Expected: test kipapp dan unit service PASS. `type-check` **masih gagal** di dua route (`importKipappPayload`/`reprocessKipappRawPayload` tidak lagi diekspor) — itu diperbaiki di Task 9; tidak ada error type lain.

- [ ] **Step 7: Commit**

```bash
git add src/application/services/kipapp/kipapp-import-service.ts tests/integration/kipapp/m1-import-service.test.ts tests/integration/kipapp/import-tim-matriks.test.ts tests/integration/kipapp/import-proyek.test.ts tests/unit/application/kipapp-import-service.test.ts
git commit -m "feat(kipapp): service impor dengan reuse raw, reprocess, dan lease"
```

---

### Task 9: Composition dan route import/reprocess

**Files:**
- Create: `src/application/composition/kipapp.ts`
- Modify: `src/app/api/v1/integrations/kipapp/import/route.ts`
- Modify: `src/app/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess/route.ts`
- Test: `tests/unit/integrations/kipapp-routes.test.ts`

**Interfaces:**
- Consumes: Task 8 (`createKipappImportService`, `KipappImportService`), `invalidatePlanningViews`
- Produces: `resolveKipappImportService(): KipappImportService`

- [ ] **Step 1: Tulis test boundary yang gagal**

Create `tests/unit/integrations/kipapp-routes.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { ConflictError } from '@/application/errors/ConflictError';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), importPayload: vi.fn(), reprocess: vi.fn() }));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/application/composition/kipapp', () => ({
  resolveKipappImportService: () => ({ importPayload: mocks.importPayload, reprocess: mocks.reprocess }),
}));

const admin = { user: { id: 'u1', pegawai: { role: 'ADMIN_HR' } } };
const result = (status: string) => ({ batchId: 'b', rawPayloadId: 'r', status, counters: { inserted: 0, updated: 0, skipped: 0, failed: 0 }, errorDetails: [], reused: false });
const post = (body: string) => new NextRequest('http://test', { method: 'POST', body });
const params = { params: Promise.resolve({ id: 'raw-1' }) };

describe('route impor KIPAPP', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); });

  it('401 tanpa sesi, 403 untuk role non-admin', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await route.POST(post('{}'))).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { role: 'PEGAWAI' } } });
    expect((await route.POST(post('{}'))).status).toBe(403);
  });

  it('envelope invalid atau body bukan JSON → 400 tanpa memanggil service', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    expect((await route.POST(post('{"scope":"rk_proyek","payload":[]}'))).status).toBe(400);
    expect((await route.POST(post('bukan-json'))).status).toBe(400);
    expect(mocks.importPayload).not.toHaveBeenCalled();
  });

  it('201 dengan success mengikuti status, termasuk ERROR pipeline', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.importPayload.mockResolvedValueOnce(result('PARTIAL'));
    const ok = await route.POST(post('{"scope":"rk_proyek","payload":[{}]}'));
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ success: true, data: { status: 'PARTIAL' } });
    expect(mocks.importPayload).toHaveBeenCalledWith(expect.objectContaining({ scope: 'rk_proyek', source: 'manual', createdById: 'u1' }));

    mocks.importPayload.mockResolvedValueOnce(result('ERROR'));
    const failed = await route.POST(post('{"scope":"proyek","payload":[{}]}'));
    expect(failed.status).toBe(201);
    expect(await failed.json()).toMatchObject({ success: false });
  });

  it('raw identik sedang diproses → 409', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.importPayload.mockRejectedValueOnce(new ConflictError('sedang diproses'));
    expect((await route.POST(post('{"scope":"proyek","payload":[{}]}'))).status).toBe(409);
  });
});

describe('route reprocess KIPAPP', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); });

  it('200 untuk OK/PARTIAL, 400 untuk ERROR, 409 bila sedang diproses, 403 non-admin', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess/route');
    mocks.reprocess.mockResolvedValueOnce(result('PARTIAL'));
    expect((await route.POST(post(''), params)).status).toBe(200);
    expect(mocks.reprocess).toHaveBeenCalledWith('raw-1');
    mocks.reprocess.mockResolvedValueOnce(result('ERROR'));
    expect((await route.POST(post(''), params)).status).toBe(400);
    mocks.reprocess.mockRejectedValueOnce(new ConflictError('sedang diproses'));
    expect((await route.POST(post(''), params)).status).toBe(409);
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { role: 'PEGAWAI' } } });
    expect((await route.POST(post(''), params)).status).toBe(403);
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm test:unit -- tests/unit/integrations/kipapp-routes.test.ts`
Expected: FAIL — route masih mengimpor fungsi yang sudah dihapus / modul composition tidak ada.

- [ ] **Step 3: Implementasi composition dan route**

Create `src/application/composition/kipapp.ts`:

```ts
/**
 * Modul: composition root integrasi KIPAPP.
 * Route import dan reprocess berbagi service yang sama dengan invalidasi planning cache.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import {
  createKipappImportService,
  type KipappImportService,
} from '@/application/services/kipapp/kipapp-import-service';

export function resolveKipappImportService(): KipappImportService {
  return createKipappImportService({ prisma, invalidateCaches: invalidatePlanningViews });
}
```

Ganti isi `src/app/api/v1/integrations/kipapp/import/route.ts`:

```ts
/**
 * Modul: API: /api/v1/integrations/kipapp/import
 * Tanggung jawab: Route handler REST; auth + validasi envelope + service impor KIPAPP.
 * Hanya PPK/ADMIN_HR. Entri divalidasi per entri oleh pipeline sehingga hasil bisa PARTIAL;
 * invalidasi cache dilakukan service setelah write commit.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { kipappImportSchema } from '@/shared/validations/kipapp.validation';
import { resolveKipappImportService } from '@/application/composition/kipapp';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** POST — Mengimpor payload KIPAPP. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminOrHR(session)) {
      throw new AuthorizationError('Forbidden');
    }

    // Body bukan JSON diperlakukan sama dengan envelope invalid (400), bukan 500.
    const body: unknown = await request.json().catch(() => null);
    const parsed = kipappImportSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError('Validation failed', parsed.error.errors);
    }

    const result = await resolveKipappImportService().importPayload({
      ...parsed.data,
      createdById: session.user?.id,
    });

    // Shape dipertahankan: success bisa false bila pipeline mengembalikan status ERROR.
    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: 201 });
  });
}
```

Ganti isi `src/app/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess/route.ts`:

```ts
/**
 * Modul: API: /api/v1/integrations/kipapp/raw-payloads/[id]/reprocess
 * Tanggung jawab: Route handler REST; auth + reprocess raw payload KIPAPP.
 * Raw yang sedang diproses menghasilkan 409 (ConflictError dari service).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { resolveKipappImportService } from '@/application/composition/kipapp';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

type Params = { params: Promise<{ id: string }> };

/** POST — Memproses ulang raw payload KIPAPP. */
export async function POST(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isAdminOrHR(session)) throw new AuthorizationError('Forbidden');

    const { id } = await params;
    const result = await resolveKipappImportService().reprocess(id);

    // statusCode kondisional dipertahankan: bagian dari kontrak pipeline (200 sukses, 400 error pipeline).
    const statusCode = result.status === 'ERROR' ? 400 : 200;
    return NextResponse.json({ success: result.status !== 'ERROR', data: result }, { status: statusCode });
  });
}
```

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `pnpm test:unit -- tests/unit/integrations/kipapp-routes.test.ts && pnpm type-check && pnpm lint`
Expected: PASS (5 test); type-check dan lint bersih.

- [ ] **Step 5: Commit**

```bash
git add src/application/composition/kipapp.ts src/app/api/v1/integrations/kipapp/import/route.ts "src/app/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess/route.ts" tests/unit/integrations/kipapp-routes.test.ts
git commit -m "feat(kipapp): route impor/reprocess lewat composition dengan 409 konflik"
```

---

### Task 10: Cutover RK hasil importer lama

**Files:**
- Create: `src/application/services/kipapp/kipapp-legacy-cutover.ts`
- Modify: `src/application/services/kipapp/kipapp-scope-rk-proyek.ts` (`prepareUnits`, `apply`)
- Create: `scripts/kipapp-legacy-rk-cutover.ts`
- Test: `tests/integration/kipapp/m1-legacy-cutover.test.ts`

**Interfaces:**
- Consumes: Task 6 (`upsertRkFromRow`, `rkAnggotaCode`, `RkProyekUnit`), Task 3, Task 4 (`clipName`)
- Produces (dari `kipapp-legacy-cutover.ts`):
  - `legacyRkCode(kipappProyekId: string, kipappPegawaiId: string): string` → `RKA-{p}-{g}`
  - `type LegacyRk = { id: string; kipappProyekId: string; kipappPegawaiId: string; associationId: string; unprovenAnchors: string[]; aktivitasIds: string[] }`
  - `findLegacyRk(db: Tx, kipappProyekId: string, kipappPegawaiId: string): Promise<LegacyRk | null>`
  - `type LegacyRkMapping = { legacyRkAnggotaId: string; reuseFor?: string; aktivitas?: Record<string, string> }`
  - `applyLegacyGroup(tx: Tx, input: { kipappProyekId: string; kipappPegawaiId: string; rows: RkProyekEntry[]; mapping?: LegacyRkMapping }, c: EntityCounters): Promise<void>`
  - `type LegacyInventoryItem`, `inventoryLegacyRk(prisma: PrismaClient): Promise<{ items: LegacyInventoryItem[]; unprovenAnchors: Array<{ associationId: string; kipappRkId: string; rkCode: string }> }>`
  - `type CutoverGroupResult = { legacyRkAnggotaId: string; status: 'APPLIED' | 'DRY_RUN' | 'FAILED'; code?: string; message?: string; counters: EntityCounters }`
  - `applyLegacyCutover(prisma: PrismaClient, input: { rawPayloadId: string; mappings: LegacyRkMapping[]; dryRun: boolean }): Promise<CutoverGroupResult[]>`

- [ ] **Step 1: Tulis test yang gagal**

Create `tests/integration/kipapp/m1-legacy-cutover.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';
import { applyLegacyCutover, inventoryLegacyRk, legacyRkCode } from '@/application/services/kipapp/kipapp-legacy-cutover';
import { rkAnggotaCode } from '@/application/services/kipapp/kipapp-rk-anggota';
import { buildM1Graph, seedM1Graph, type M1Graph } from './m1-graph';

const prisma = new PrismaClient();
const service = createKipappImportService({ prisma, invalidateCaches: async () => undefined });

/** Meniru keluaran importer lama: satu RK kasar per Proyek×Pegawai + association ber-anggotaid. */
async function createLegacyRk(graph: M1Graph, pegawaiIndex: number, aktivitas: Array<{ code: string; deleted?: boolean }>) {
  const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: graph.ids.proyek1 } });
  const pegawaiRef = graph.pegawai[pegawaiIndex];
  const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { kipappPegawaiId: pegawaiRef.pegawaiid } });
  const rk = await prisma.rKAnggota.create({
    data: { proyekId: proyek.id, code: legacyRkCode(graph.ids.proyek1, pegawaiRef.pegawaiid), name: 'RK kasar lama', status: 'DRAFT' },
  });
  await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: rk.id, pegawaiId: pegawai.id, kipappAnggotaId: graph.anggotaId(1, pegawaiIndex) } });
  const created = [];
  for (const a of aktivitas) {
    created.push(await prisma.aktivitas.create({
      data: { rkAnggotaId: rk.id, code: a.code, name: `Aktivitas ${a.code}`, buktiUrl: 'https://bukti.test/x', deletedAt: a.deleted ? new Date() : null },
    }));
  }
  return { rk, aktivitas: created };
}

async function importRows(graph: M1Graph, key: string, rows: unknown[]) {
  return service.importPayload({ scope: 'rk_proyek', source: 'test', externalKey: `${key}-${graph.prefix}`, payload: rows });
}

describe('cutover RK importer lama (M1 §4.5)', () => {
  let graph: M1Graph;
  const rk = (n: number) => `${graph.prefix}9${String(n).padStart(2, '0')}`;

  beforeAll(async () => { graph = buildM1Graph(); await seedM1Graph(prisma, graph); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('RK lama tanpa aktivitas diganti otomatis dan diarsipkan (soft delete); impor ulang idempoten', async () => {
    const legacy = await createLegacyRk(graph, 0, []);
    const rows = [graph.rkRow({ rkproyekid: rk(1), pegawai: 0 }), graph.rkRow({ rkproyekid: rk(2), pegawai: 0 })];
    expect((await importRows(graph, 'auto', rows)).status).toBe('OK');
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ deletedAt: expect.any(Date) });
    expect(await prisma.anggotaRKAnggota.count({ where: { rkAnggotaId: legacy.rk.id, deletedAt: null } })).toBe(0);
    expect(await prisma.anggotaRKAnggota.count({ where: { kipappRkId: { in: [rk(1), rk(2)] } } })).toBe(2);

    const again = await importRows(graph, 'auto', rows);
    expect(again.counters).toMatchObject({ inserted: 0, failed: 0 });
  });

  it('RK lama beraktivitas tanpa pemetaan: seluruh kelompok gagal, kelompok lain tetap sukses', async () => {
    const legacy = await createLegacyRk(graph, 1, [{ code: 'A1' }]);
    const result = await importRows(graph, 'blocked', [
      graph.rkRow({ rkproyekid: rk(3), pegawai: 1 }),
      graph.rkRow({ rkproyekid: rk(4), pegawai: 1 }),
      graph.rkRow({ rkproyekid: rk(5), pegawai: 2 }),
    ]);
    expect(result.status).toBe('PARTIAL');
    expect(result.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[0, 'LEGACY_RK_MAPPING_REQUIRED'], [1, 'LEGACY_RK_MAPPING_REQUIRED']]);
    expect(await prisma.rKAnggota.count({ where: { code: { in: [rkAnggotaCode(rk(3)), rkAnggotaCode(rk(4))] } } })).toBe(0);
    expect(await prisma.aktivitas.count({ where: { rkAnggotaId: legacy.rk.id } })).toBe(1);

    const inventory = await inventoryLegacyRk(prisma);
    expect(inventory.items).toContainEqual(expect.objectContaining({ rkAnggotaId: legacy.rk.id, aktivitasAktif: 1, suggestedAction: 'MAPPING_REQUIRED' }));
  });

  it('pemetaan satu tujuan memakai ulang ID RK lama; dry-run tidak menyimpan; apply ulang idempoten', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 0, [{ code: 'S1' }, { code: 'S2', deleted: true }]);
    const target = `${fresh.prefix}901`;
    const blocked = await importRows(fresh, 'single', [fresh.rkRow({ rkproyekid: target, pegawai: 0 })]);
    const mapping = [{ legacyRkAnggotaId: legacy.rk.id, reuseFor: target }];

    const dry = await applyLegacyCutover(prisma, { rawPayloadId: blocked.rawPayloadId, mappings: mapping, dryRun: true });
    expect(dry[0].status).toBe('DRY_RUN');
    expect((await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).code).toBe(legacyRkCode(fresh.ids.proyek1, fresh.pegawai[0].pegawaiid));

    const applied = await applyLegacyCutover(prisma, { rawPayloadId: blocked.rawPayloadId, mappings: mapping, dryRun: false });
    expect(applied[0].status).toBe('APPLIED');
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ code: rkAnggotaCode(target), deletedAt: null });
    expect(await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: target } })).toMatchObject({ rkAnggotaId: legacy.rk.id });
    expect(await prisma.aktivitas.count({ where: { rkAnggotaId: legacy.rk.id } })).toBe(2);

    const retry = await applyLegacyCutover(prisma, { rawPayloadId: blocked.rawPayloadId, mappings: mapping, dryRun: false });
    expect(retry[0]).toMatchObject({ status: 'APPLIED', counters: { inserted: 0, updated: 0 } });
    expect((await service.reprocess(blocked.rawPayloadId)).status).toBe('OK');
  });

  it('pemetaan beberapa tujuan memindahkan setiap aktivitas (termasuk soft-deleted) dan mengarsipkan RK lama', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 1, [{ code: 'M1' }, { code: 'M2', deleted: true }]);
    const [t1, t2] = [`${fresh.prefix}911`, `${fresh.prefix}912`];
    const blocked = await importRows(fresh, 'multi', [fresh.rkRow({ rkproyekid: t1, pegawai: 1 }), fresh.rkRow({ rkproyekid: t2, pegawai: 1 })]);
    const [a1, a2] = legacy.aktivitas;

    const incomplete = await applyLegacyCutover(prisma, {
      rawPayloadId: blocked.rawPayloadId, dryRun: false,
      mappings: [{ legacyRkAnggotaId: legacy.rk.id, aktivitas: { [a1.id]: t1 } }],
    });
    expect(incomplete[0]).toMatchObject({ status: 'FAILED', code: 'LEGACY_RK_MAPPING_REQUIRED' });
    expect(await prisma.rKAnggota.count({ where: { code: { in: [rkAnggotaCode(t1), rkAnggotaCode(t2)] } } })).toBe(0);

    const applied = await applyLegacyCutover(prisma, {
      rawPayloadId: blocked.rawPayloadId, dryRun: false,
      mappings: [{ legacyRkAnggotaId: legacy.rk.id, aktivitas: { [a1.id]: t1, [a2.id]: t2 } }],
    });
    expect(applied[0].status).toBe('APPLIED');
    const target1 = await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: t1 } });
    const target2 = await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: t2 } });
    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: a1.id } })).toMatchObject({ rkAnggotaId: target1.rkAnggotaId, buktiUrl: 'https://bukti.test/x' });
    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: a2.id } })).toMatchObject({ rkAnggotaId: target2.rkAnggotaId, deletedAt: expect.any(Date) });
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ deletedAt: expect.any(Date) });
  });

  it('collision kode aktivitas di tujuan membatalkan seluruh kelompok', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const target = `${fresh.prefix}921`;
    expect((await importRows(fresh, 'pre', [fresh.rkRow({ rkproyekid: target, pegawai: 2 })])).status).toBe('OK');
    const targetRk = await prisma.anggotaRKAnggota.findUniqueOrThrow({ where: { kipappRkId: target } });
    await prisma.aktivitas.create({ data: { rkAnggotaId: targetRk.rkAnggotaId, code: 'DUP', name: 'Sudah ada' } });
    const legacy = await createLegacyRk(fresh, 2, [{ code: 'DUP' }]);
    const blocked = await importRows(fresh, 'collide', [fresh.rkRow({ rkproyekid: target, pegawai: 2 })]);

    const result = await applyLegacyCutover(prisma, {
      rawPayloadId: blocked.rawPayloadId, dryRun: false,
      mappings: [{ legacyRkAnggotaId: legacy.rk.id, aktivitas: { [legacy.aktivitas[0].id]: target } }],
    });
    expect(result[0]).toMatchObject({ status: 'FAILED', code: 'AKTIVITAS_CODE_COLLISION' });
    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: legacy.aktivitas[0].id } })).toMatchObject({ rkAnggotaId: legacy.rk.id });
    expect(await prisma.rKAnggota.findUniqueOrThrow({ where: { id: legacy.rk.id } })).toMatchObject({ deletedAt: null });
  });

  it('anchor kipappRkId lama yang tidak terbukti memblokir kelompok', async () => {
    const fresh = buildM1Graph();
    await seedM1Graph(prisma, fresh);
    const legacy = await createLegacyRk(fresh, 0, []);
    await prisma.anggotaRKAnggota.updateMany({ where: { rkAnggotaId: legacy.rk.id }, data: { kipappRkId: `${fresh.prefix}999` } });
    const result = await importRows(fresh, 'unproven', [fresh.rkRow({ rkproyekid: `${fresh.prefix}931`, pegawai: 0 })]);
    expect(result.errorDetails[0]).toMatchObject({ code: 'LEGACY_RK_MAPPING_REQUIRED', message: expect.stringMatching(/tidak terbukti/) });
    expect((await inventoryLegacyRk(prisma)).unprovenAnchors).toContainEqual(expect.objectContaining({ kipappRkId: `${fresh.prefix}999` }));
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `pnpm exec vitest run tests/integration/kipapp/m1-legacy-cutover.test.ts`
Expected: FAIL — modul `kipapp-legacy-cutover` tidak ditemukan.

- [ ] **Step 3: Implementasi modul cutover**

Create `src/application/services/kipapp/kipapp-legacy-cutover.ts`:

```ts
/**
 * Modul: cutover RK Anggota hasil importer lama (spec M1 §4.5).
 * Importer lama membuat satu RK kasar per Proyek×Pegawai (kode `RKA-{proyekid}-{pegawaiid}`)
 * yang melebur banyak RK KIPAPP. Modul ini menginventarisasi (read-only) dan menggantinya
 * dengan RK per-`rkproyekid` tanpa kehilangan atau salah atribusi aktivitas.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { rkProyekEntrySchema, type RkProyekEntry } from '@/shared/validations/kipapp.validation';
import {
  KIPAPP_ENTRY_TX_OPTIONS,
  KipappEntryError,
  emptyEntityCounters,
  record,
  type EntityCounters,
  type Tx,
} from '@/application/services/kipapp/kipapp-entry';
import { clipName } from '@/application/services/kipapp/kipapp-resolvers';
import { rkAnggotaCode, upsertRkFromRow } from '@/application/services/kipapp/kipapp-rk-anggota';

const LEGACY_CODE = /^RKA-(\d+)-(\d+)$/;

export function legacyRkCode(kipappProyekId: string, kipappPegawaiId: string): string {
  return `RKA-${kipappProyekId}-${kipappPegawaiId}`;
}

export type LegacyRk = {
  id: string;
  kipappProyekId: string;
  kipappPegawaiId: string;
  associationId: string;
  unprovenAnchors: string[];
  /** Termasuk aktivitas soft-deleted: FK-nya tetap menunjuk RK lama. */
  aktivitasIds: string[];
};

/** RK lama dikenali dari kode + Proyek ber-ID KIPAPP + association aktif ber-anggotaid (spec §4.1). */
export async function findLegacyRk(db: Tx, kipappProyekId: string, kipappPegawaiId: string): Promise<LegacyRk | null> {
  const rk = await db.rKAnggota.findFirst({
    where: {
      code: legacyRkCode(kipappProyekId, kipappPegawaiId),
      deletedAt: null,
      proyek: { kipappProyekId, deletedAt: null },
      anggota: { some: { deletedAt: null, kipappAnggotaId: { not: null }, pegawai: { kipappPegawaiId } } },
    },
    include: {
      anggota: { where: { deletedAt: null }, include: { pegawai: { select: { kipappPegawaiId: true } } } },
      aktivitas: { select: { id: true } },
    },
  });
  if (!rk) return null;
  const association = rk.anggota.find((a) => a.pegawai.kipappPegawaiId === kipappPegawaiId);
  if (!association) return null;
  return {
    id: rk.id,
    kipappProyekId,
    kipappPegawaiId,
    associationId: association.id,
    unprovenAnchors: rk.anggota.flatMap((a) => (a.kipappRkId ? [a.kipappRkId] : [])),
    aktivitasIds: rk.aktivitas.map((a) => a.id),
  };
}

/** Pemetaan hasil review: `reuseFor` (satu tujuan) ATAU `aktivitas` (aktivitasId → rkproyekid). */
export type LegacyRkMapping = { legacyRkAnggotaId: string; reuseFor?: string; aktivitas?: Record<string, string> };

async function archiveLegacy(tx: Tx, legacy: LegacyRk, c: EntityCounters): Promise<void> {
  const now = new Date();
  // Soft delete, bukan hard delete: jejak RK kasar tetap dapat diaudit.
  const archived = await tx.anggotaRKAnggota.updateMany({ where: { rkAnggotaId: legacy.id, deletedAt: null }, data: { deletedAt: now } });
  await tx.rKAnggota.update({ where: { id: legacy.id }, data: { deletedAt: now } });
  c.updated += 1 + archived.count;
}

/**
 * Memproses satu kelompok Proyek×Pegawai secara atomik. Tanpa pemetaan, hanya kasus
 * "RK lama tanpa aktivitas" yang boleh diganti otomatis; selainnya gagal dengan
 * `LEGACY_RK_MAPPING_REQUIRED` tanpa membuat RK per-ID pada kelompok itu.
 */
export async function applyLegacyGroup(
  tx: Tx,
  input: { kipappProyekId: string; kipappPegawaiId: string; rows: RkProyekEntry[]; mapping?: LegacyRkMapping },
  c: EntityCounters,
): Promise<void> {
  const legacy = await findLegacyRk(tx, input.kipappProyekId, input.kipappPegawaiId);
  if (!legacy) {
    // Kelompok sudah di-cutover sebelumnya: proses baris seperti biasa (idempoten).
    for (const row of input.rows) await upsertRkFromRow(tx, row, c);
    return;
  }
  const required = (reason: string) =>
    new KipappEntryError(
      'LEGACY_RK_MAPPING_REQUIRED',
      `RK lama ${legacy.id} (Proyek ${legacy.kipappProyekId}, Pegawai ${legacy.kipappPegawaiId}): ${reason}`,
    );

  if (legacy.unprovenAnchors.length > 0) {
    throw required(`anchor kipappRkId ${legacy.unprovenAnchors.join(', ')} asalnya tidak terbukti sebagai rkproyekid; butuh crosswalk eksplisit`);
  }
  if (legacy.aktivitasIds.length === 0) {
    for (const row of input.rows) await upsertRkFromRow(tx, row, c);
    await archiveLegacy(tx, legacy, c);
    return;
  }

  const mapping = input.mapping;
  if (!mapping) {
    throw required(`memiliki ${legacy.aktivitasIds.length} aktivitas; jalankan preflight lalu terapkan pemetaan eksplisit (scripts/kipapp-legacy-rk-cutover.ts)`);
  }
  if (mapping.legacyRkAnggotaId !== legacy.id) throw required('pemetaan merujuk RK lama lain');

  if (mapping.reuseFor !== undefined) {
    if (mapping.aktivitas) throw required('reuseFor dan aktivitas tidak boleh dipakai bersamaan');
    const target = input.rows.find((row) => row.rkproyekid === mapping.reuseFor);
    if (!target) throw required(`RK tujuan ${mapping.reuseFor} tidak ada di payload untuk Proyek/Pegawai ini`);
    if (await tx.anggotaRKAnggota.findUnique({ where: { kipappRkId: target.rkproyekid } })) {
      throw required(`RK tujuan ${target.rkproyekid} sudah tertaut ke RK lain`);
    }
    // Satu tujuan: ID RK lama dipakai ulang sehingga FK seluruh aktivitas tetap valid.
    await tx.rKAnggota.update({ where: { id: legacy.id }, data: { code: rkAnggotaCode(target.rkproyekid), name: clipName(target.rencanakinerja) } });
    await tx.anggotaRKAnggota.update({ where: { id: legacy.associationId }, data: { kipappRkId: target.rkproyekid, kipappAnggotaId: target.anggotaid } });
    c.updated += 2;
    for (const row of input.rows) {
      if (row.rkproyekid !== target.rkproyekid) await upsertRkFromRow(tx, row, c);
    }
    return;
  }

  const plan = mapping.aktivitas ?? {};
  const foreign = Object.keys(plan).filter((id) => !legacy.aktivitasIds.includes(id));
  if (foreign.length > 0) throw required(`aktivitas ${foreign.join(', ')} bukan milik RK lama ini`);
  const targets = new Set(input.rows.map((row) => row.rkproyekid));
  for (const aktivitasId of legacy.aktivitasIds) {
    if (!plan[aktivitasId] || !targets.has(plan[aktivitasId])) {
      throw required(`aktivitas ${aktivitasId} belum dipetakan ke RK tujuan yang ada di payload`);
    }
  }

  const rkIdByKipapp = new Map<string, string>();
  for (const row of input.rows) rkIdByKipapp.set(row.rkproyekid, (await upsertRkFromRow(tx, row, c)).id);
  for (const aktivitasId of legacy.aktivitasIds) {
    const targetRkId = rkIdByKipapp.get(plan[aktivitasId]) as string;
    const aktivitas = await tx.aktivitas.findUniqueOrThrow({ where: { id: aktivitasId } });
    if (aktivitas.deletedAt === null) {
      const clash = await tx.aktivitas.findFirst({
        where: { id: { not: aktivitas.id }, rkAnggotaId: targetRkId, kegiatanId: aktivitas.kegiatanId, code: aktivitas.code, deletedAt: null },
      });
      if (clash) {
        throw new KipappEntryError('AKTIVITAS_CODE_COLLISION', `Kode aktivitas ${aktivitas.code} sudah dipakai di RK tujuan ${plan[aktivitasId]}; selesaikan manual`);
      }
    }
    // Hanya FK yang dipindah; bukti, approval, dan relasi Kegiatan tetap utuh.
    await tx.aktivitas.update({ where: { id: aktivitas.id }, data: { rkAnggotaId: targetRkId } });
    record(c, 'updated');
  }
  await archiveLegacy(tx, legacy, c);
}

export type LegacyInventoryItem = {
  rkAnggotaId: string;
  code: string;
  kipappProyekId: string;
  kipappPegawaiId: string;
  kipappAnggotaIds: string[];
  aktivitasAktif: number;
  aktivitasTerhapus: number;
  unprovenAnchors: string[];
  suggestedAction: 'AUTO_REPLACE' | 'MAPPING_REQUIRED' | 'BLOCKED_UNPROVEN_ANCHOR';
};

/** Preflight read-only: inventaris RK lama dan anchor yang asalnya tidak terbukti. */
export async function inventoryLegacyRk(prisma: PrismaClient) {
  const rks = await prisma.rKAnggota.findMany({
    where: { deletedAt: null, code: { startsWith: 'RKA-' }, proyek: { kipappProyekId: { not: null } } },
    include: { anggota: { where: { deletedAt: null } }, aktivitas: { select: { deletedAt: true } } },
  });
  const items: LegacyInventoryItem[] = rks.flatMap((rk) => {
    const match = LEGACY_CODE.exec(rk.code);
    if (!match || !rk.anggota.some((a) => a.kipappAnggotaId !== null)) return [];
    const unprovenAnchors = rk.anggota.flatMap((a) => (a.kipappRkId ? [a.kipappRkId] : []));
    const aktivitasAktif = rk.aktivitas.filter((a) => a.deletedAt === null).length;
    const aktivitasTerhapus = rk.aktivitas.length - aktivitasAktif;
    return [{
      rkAnggotaId: rk.id,
      code: rk.code,
      kipappProyekId: match[1],
      kipappPegawaiId: match[2],
      kipappAnggotaIds: rk.anggota.flatMap((a) => (a.kipappAnggotaId ? [a.kipappAnggotaId] : [])),
      aktivitasAktif,
      aktivitasTerhapus,
      unprovenAnchors,
      suggestedAction: unprovenAnchors.length > 0
        ? 'BLOCKED_UNPROVEN_ANCHOR'
        : rk.aktivitas.length === 0 ? 'AUTO_REPLACE' : 'MAPPING_REQUIRED',
    }];
  });

  const anchored = await prisma.anggotaRKAnggota.findMany({
    where: { kipappRkId: { not: null } },
    select: { id: true, kipappRkId: true, rkAnggota: { select: { code: true } } },
  });
  const unprovenAnchors = anchored
    .filter((a) => a.rkAnggota.code !== rkAnggotaCode(a.kipappRkId as string))
    .map((a) => ({ associationId: a.id, kipappRkId: a.kipappRkId as string, rkCode: a.rkAnggota.code }));

  return { items, unprovenAnchors };
}

export type CutoverGroupResult = {
  legacyRkAnggotaId: string;
  status: 'APPLIED' | 'DRY_RUN' | 'FAILED';
  code?: string;
  message?: string;
  counters: EntityCounters;
};

class DryRunRollback extends Error {}

/** Menerapkan pemetaan yang sudah direview terhadap baris raw `rk_proyek`; satu transaksi per kelompok. */
export async function applyLegacyCutover(
  prisma: PrismaClient,
  input: { rawPayloadId: string; mappings: LegacyRkMapping[]; dryRun: boolean },
): Promise<CutoverGroupResult[]> {
  const raw = await prisma.kipappRawPayload.findUnique({ where: { id: input.rawPayloadId } });
  if (!raw || raw.scope !== 'rk_proyek' || !Array.isArray(raw.payload)) {
    throw new Error(`Raw payload rk_proyek ${input.rawPayloadId} tidak ditemukan`);
  }
  const rows = raw.payload.flatMap((item) => {
    const parsed = rkProyekEntrySchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });

  const results: CutoverGroupResult[] = [];
  for (const mapping of input.mappings) {
    const legacyRk = await prisma.rKAnggota.findUnique({ where: { id: mapping.legacyRkAnggotaId } });
    const match = legacyRk ? LEGACY_CODE.exec(legacyRk.code) : null;
    if (!match) {
      const alreadyReused = legacyRk !== null && mapping.reuseFor !== undefined && legacyRk.code === rkAnggotaCode(mapping.reuseFor);
      results.push(alreadyReused
        ? { legacyRkAnggotaId: mapping.legacyRkAnggotaId, status: 'APPLIED', message: 'Sudah diterapkan sebelumnya', counters: emptyEntityCounters() }
        : { legacyRkAnggotaId: mapping.legacyRkAnggotaId, status: 'FAILED', code: 'LEGACY_RK_MAPPING_REQUIRED', message: 'Bukan RK hasil importer lama', counters: emptyEntityCounters() });
      continue;
    }
    const [, kipappProyekId, kipappPegawaiId] = match;
    const groupRows = rows.filter((row) => row.proyekid === kipappProyekId && row.pegawaiid === kipappPegawaiId);
    const counters = emptyEntityCounters();
    try {
      await prisma.$transaction(async (tx) => {
        await applyLegacyGroup(tx, { kipappProyekId, kipappPegawaiId, rows: groupRows, mapping }, counters);
        if (input.dryRun) throw new DryRunRollback();
      }, KIPAPP_ENTRY_TX_OPTIONS);
      results.push({ legacyRkAnggotaId: mapping.legacyRkAnggotaId, status: 'APPLIED', counters });
    } catch (error) {
      if (error instanceof DryRunRollback) {
        results.push({ legacyRkAnggotaId: mapping.legacyRkAnggotaId, status: 'DRY_RUN', counters });
        continue;
      }
      results.push({
        legacyRkAnggotaId: mapping.legacyRkAnggotaId,
        status: 'FAILED',
        code: error instanceof KipappEntryError ? error.code : 'ENTRY_FAILED',
        message: error instanceof Error ? error.message : String(error),
        counters: emptyEntityCounters(),
      });
    }
  }
  return results;
}
```

- [ ] **Step 4: Kelompokkan baris RK lama di handler `rk_proyek`**

Di `src/application/services/kipapp/kipapp-scope-rk-proyek.ts`, ganti import dan objek handler:

```ts
import { rkProyekEntrySchema, type RkProyekEntry } from '@/shared/validations/kipapp.validation';
import { foldDuplicateIds, type EntryUnit, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import { applyLegacyGroup, findLegacyRk } from '@/application/services/kipapp/kipapp-legacy-cutover';
import { upsertRkFromRow } from '@/application/services/kipapp/kipapp-rk-anggota';
```

```ts
export const rkProyekHandler: KipappScopeHandler<RkProyekEntry, RkProyekUnit> = {
  schema: rkProyekEntrySchema,

  async prepareUnits(prisma, valid) {
    const folded = foldDuplicateIds(valid, (row) => row.rkproyekid);
    const units: EntryUnit<RkProyekUnit>[] = [];
    // Kelompok Proyek×Pegawai yang masih punya RK kasar lama diproses atomik sebagai satu unit (spec §4.5).
    const legacyByPair = new Map<string, EntryUnit<RkProyekUnit> | null>();
    for (const unit of folded.units) {
      const row = unit.value;
      const pair = `${row.proyekid}:${row.pegawaiid}`;
      if (!legacyByPair.has(pair)) {
        const legacy = await findLegacyRk(prisma, row.proyekid, row.pegawaiid);
        const group: EntryUnit<RkProyekUnit> | null = legacy
          ? { entries: [], externalId: `legacy:${legacy.id}`, value: { rows: [], legacy: { kipappProyekId: row.proyekid, kipappPegawaiId: row.pegawaiid } } }
          : null;
        legacyByPair.set(pair, group);
        if (group) units.push(group);
      }
      const group = legacyByPair.get(pair);
      if (group) {
        group.entries.push(...unit.entries);
        group.value.rows.push(row);
        continue;
      }
      units.push({ entries: unit.entries, externalId: unit.externalId, value: { rows: [row] } });
    }
    return { units, errors: folded.errors };
  },

  async apply(tx, unit, c) {
    if (unit.legacy) {
      await applyLegacyGroup(tx, { ...unit.legacy, rows: unit.rows }, c);
      return;
    }
    for (const row of unit.rows) await upsertRkFromRow(tx, row, c);
  },
};
```

- [ ] **Step 5: Tulis CLI cutover**

Create `scripts/kipapp-legacy-rk-cutover.ts`:

```ts
/**
 * Skrip cutover RK Anggota hasil importer lama KIPAPP (spec M1 §4.5).
 *
 *   preflight — inventaris read-only, cetak JSON ke stdout (aman di database target)
 *   apply     — terapkan pemetaan yang SUDAH direview; satu transaksi per kelompok
 *
 * Pemakaian:
 *   pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts preflight > preflight.json
 *   pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts apply --raw <rawPayloadId> --mapping mapping.json --dry-run
 *   pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts apply --raw <rawPayloadId> --mapping mapping.json --confirm
 *
 * Format mapping.json: [{ "legacyRkAnggotaId": "...", "reuseFor": "<rkproyekid>" }]
 *   atau [{ "legacyRkAnggotaId": "...", "aktivitas": { "<aktivitasId>": "<rkproyekid>" } }]
 */

import { readFileSync } from 'node:fs';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import {
  applyLegacyCutover,
  inventoryLegacyRk,
  type LegacyRkMapping,
} from '@/application/services/kipapp/kipapp-legacy-cutover';

function flag(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const command = process.argv[2];
    if (command === 'preflight') {
      console.log(JSON.stringify(await inventoryLegacyRk(prisma), null, 2));
      return;
    }
    if (command === 'apply') {
      const rawPayloadId = flag('--raw');
      const mappingPath = flag('--mapping');
      const dryRun = process.argv.includes('--dry-run');
      if (!rawPayloadId || !mappingPath) throw new Error('Wajib --raw <rawPayloadId> dan --mapping <file.json>');
      // Mutasi data domain hanya dengan konfirmasi eksplisit.
      if (!dryRun && !process.argv.includes('--confirm')) throw new Error('Tambahkan --dry-run untuk simulasi atau --confirm untuk menerapkan');
      const mappings = JSON.parse(readFileSync(mappingPath, 'utf8')) as LegacyRkMapping[];
      const results = await applyLegacyCutover(prisma, { rawPayloadId, mappings, dryRun });
      console.log(JSON.stringify(results, null, 2));
      if (!dryRun && results.some((r) => r.status === 'APPLIED')) await invalidatePlanningViews();
      if (results.some((r) => r.status === 'FAILED')) process.exitCode = 1;
      return;
    }
    throw new Error('Perintah: preflight | apply');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
```

- [ ] **Step 6: Jalankan test, pastikan lulus**

Run: `pnpm exec vitest run tests/integration/kipapp && pnpm type-check && pnpm lint`
Expected: seluruh test kipapp PASS; type-check dan lint bersih.

- [ ] **Step 7: Uji CLI preflight terhadap kinara_test (read-only)**

```bash
set -a; . ./.env.test; set +a
pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts preflight | head -40
pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts apply --raw x --mapping /dev/null; echo "exit=$?"
```

Expected: preflight mencetak JSON `{ "items": [...], "unprovenAnchors": [...] }`; perintah kedua gagal dengan pesan `--dry-run ... --confirm` dan `exit=1` (tidak ada mutasi). Jalankan **hanya** dengan `.env.test` — jangan pernah terhadap DB development/produksi pada tahap ini.

- [ ] **Step 8: Commit**

```bash
git add src/application/services/kipapp/kipapp-legacy-cutover.ts src/application/services/kipapp/kipapp-scope-rk-proyek.ts scripts/kipapp-legacy-rk-cutover.ts tests/integration/kipapp/m1-legacy-cutover.test.ts
git commit -m "feat(kipapp): cutover RK kasar importer lama dengan pemetaan eksplisit"
```

---

### Task 11: Dokumentasi dan verifikasi menyeluruh

**Files:**
- Modify: `CLAUDE.md` (bullet **KIPAPP** di bagian "Integrasi")
- Modify (bila menyebut constraint lama): hasil `grep` di Step 1

**Interfaces:**
- Consumes: seluruh task sebelumnya
- Produces: —

- [ ] **Step 1: Cari dokumentasi yang menyebut kontrak lama**

```bash
grep -rn "tim_matriks\|kipapp_anggota_id\|kipappAnggotaId\|scope \`proyek\`" CLAUDE.md GUIDE.md docs --include=*.md | grep -v "docs/superpowers/"
```

Expected: daftar baris. Untuk setiap baris yang menyatakan scope hanya `tim_matriks`/`proyek`, `kipappAnggotaId` unik, atau `proyek` membuat RK Anggota — perbarui agar sesuai implementasi. Baris lain jangan disentuh.

- [ ] **Step 2: Perbarui bullet KIPAPP di `CLAUDE.md`**

Ganti bullet yang diawali `- **KIPAPP** — hanya PPK/ADMIN_HR.` dengan:

```markdown
- **KIPAPP** — hanya PPK/ADMIN_HR. Memvalidasi envelope, menyimpan
  `KipappRawPayload`/`KipappImportBatch`, lalu memproses scope `tim_matriks`,
  `proyek` (Proyek + PIC saja), dan `rk_proyek` (satu `RKAnggota` per
  `rkproyekid`; `kipappAnggotaId` adalah referensi non-unik). Setiap entri
  divalidasi dan ditulis dalam transaksinya sendiri; detail gagal di
  `errorDetails`. Raw sukses dengan konteks sama dipakai ulang **dan dievaluasi
  ulang** (last-sync-wins), bukan dilewati. Raw diproses di bawah lease
  ber-fencing; raw yang sedang diproses → 409. Pertahankan external ID, filter
  `deletedAt: null`, penolakan ID KIPAPP soft-deleted, counter
  `inserted/updated/skipped/failed`, status `OK/PARTIAL/ERROR`, dan invalidasi
  planning cache. **Pipeline memang dapat menghasilkan `PARTIAL` — jangan
  diam-diam mengubahnya jadi all-or-nothing.** RK kasar importer lama dicutover
  lewat `scripts/kipapp-legacy-rk-cutover.ts` (preflight read-only, apply butuh
  pemetaan yang direview).
```

- [ ] **Step 3: Verifikasi menyeluruh**

```bash
git diff --check
pnpm type-check
pnpm lint
pnpm test
pnpm test:coverage
```

Expected: semua bersih/hijau. Di laporan coverage, periksa file baru `src/application/services/kipapp/*.ts` dan `src/application/composition/kipapp.ts` ≥80% lines/branches. Bila ada file yang tidak masuk laporan karena `exclude` di `vitest.config.ts`, catat — jangan klaim ter-gate.

- [ ] **Step 4: Pastikan tidak ada sisa pemanggil API lama**

```bash
grep -rn "importKipappPayload\|reprocessKipappRawPayload\|transformTimMatriks\|transformProyek" src tests scripts
```

Expected: tidak ada output.

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md
git commit -m "docs(kipapp): perbarui kontrak integrasi KIPAPP setelah M1"
```

---

## Runbook rilis (bukan task kode — dijalankan user)

1. Deploy migration (`pnpm db:migrate:deploy`) sesuai prosedur rilis biasa.
2. Di database target, jalankan **preflight read-only**: `pnpm exec tsx scripts/kipapp-legacy-rk-cutover.ts preflight > preflight.json`. Hasil kosong = cutover selesai tanpa tindakan.
3. Impor `rk_proyek` per pegawai/tim. Kelompok `AUTO_REPLACE` selesai otomatis; kelompok `MAPPING_REQUIRED` gagal terarah dengan `LEGACY_RK_MAPPING_REQUIRED` (status PARTIAL).
4. Untuk setiap kelompok `MAPPING_REQUIRED`, susun `mapping.json`, review bersama ketua tim, jalankan `--dry-run`, lalu `--confirm`. Kelompok `BLOCKED_UNPROVEN_ANCHOR` butuh crosswalk manual dan tidak boleh dinyatakan selesai.
5. Reprocess raw `rk_proyek` yang tadinya PARTIAL; harus menjadi OK.
