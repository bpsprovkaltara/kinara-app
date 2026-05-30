# Plan B: Mekanisme Sinkronisasi & Autentikasi KIPAPP

> **Status:** DRAFT — to be defined
> **Tanggal:** 2026-05-22
> **Dependensi:** [Plan A — Integrasi Struktur Data](./2026-05-22-kipapp-structural-integration.md) harus selesai terlebih dahulu (lightweight staging, ingest pipeline, entity domain dengan `kipapp_*` columns)

**Goal:** Menyediakan mekanisme otomatis untuk mengambil data dari API KIPAPP, menyimpannya ke `KipappRawPayload` (reuse pipeline Plan A), dan menjadwalkan sync berkala — tanpa duplikasi logic transform.

**Architecture:** Adapter layer di atas ingest pipeline Plan A. `KipappHttpClient` fetch data → `ReceiveRawPayload` (sama dengan JSON import manual). Auth terpisah di `KipappAuthProvider`. Scheduler trigger fetch + ingest.

---

## 1. Prasyarat (dari Plan A)

Sebelum Plan B dieksekusi, Plan A harus sudah menyediakan:

| Komponen | Status yang dibutuhkan |
|----------|------------------------|
| `KipappRawPayload` + `KipappImportBatch` | Model, repository, use cases |
| `ReceiveRawPayload` | Terima payload + simpan ke staging |
| `TransformTimMatriks` | Upsert entity dari scope `tim_matriks` |
| `TransformProyek` | Upsert entity dari scope `proyek` |
| `POST /integrations/kipapp/import` | Manual JSON import (PPK/ADMIN_HR) |
| `POST .../raw-payloads/[id]/reprocess` | Replay transform |
| Zod schema payload KIPAPP | `kipapp.validation.ts` |

Plan B **tidak** mengubah schema domain — hanya menambah layer fetch + auth + schedule di atas pipeline yang sudah ada.

---

## 2. Scope Tentative

### In Scope (rencana)

1. **`KipappAuthProvider`** — capture, refresh, dan simpan token KIPAPP secara aman
2. **`KipappHttpClient`** — typed wrapper untuk endpoint KIPAPP yang sudah dikenal + endpoint baru
3. **Adapter fetch → ingest** — response API langsung masuk `ReceiveRawPayload` (reuse Plan A)
4. **Scheduler** — trigger sync periodik (Vercel cron, GitHub Actions, atau `node-cron`)
5. **Conflict policy** — dokumentasi field mana KIPAPP vs kinara sebagai source-of-truth
6. **Secret management** — rotasi token, env vars, encrypted storage
7. **Endpoint discovery** — daftar endpoint yang perlu di-capture sebelum implementasi penuh

### Out of Scope (fase ini)

- Two-way sync Kinara → KIPAPP
- Real-time webhook dari KIPAPP (jika tidak tersedia di API resmi)
- UI admin untuk konfigurasi auth (bisa follow-up setelah MVP sync)
- Scraping Playwright production-grade (opsi, bukan default)

---

## 3. Opsi Autentikasi KIPAPP

Berdasarkan intercept di [kipapp-scraping.md](./kipapp-scraping.md):

| Opsi | Mekanisme | Pros | Cons |
|------|-----------|------|------|
| **A — Manual JWT** | Admin paste Bearer token dari browser DevTools | Paling sederhana, cepat MVP | Token expire manual, tidak scalable |
| **B — Playwright headless** | Automate login SSO BPS Keycloak, capture session | Hands-off setelah setup | Fragile (UI SSO berubah), butuh headless browser di server |
| **C — Keycloak password grant** | Direct grant ke Keycloak dengan service account | Stabil, refreshable | Perlu kredensial service account, mungkin diblokir policy BPS |

**Rekomendasi fase awal:** Opsi A untuk dev/staging, evaluasi Opsi C untuk production setelah konfirmasi dengan tim infra BPS.

### Token storage (semua opsi)

```
KIPAPP_AUTH_ENCRYPTION_KEY=<32-byte hex dari env>
```

- Token disimpan encrypted at-rest (AES-256-GCM)
- Table opsional: `kipapp_auth_credential` (scope, encryptedToken, expiresAt, refreshedAt) — **belum didefinisikan di Plan A**, tambah di Plan B implementasi
- Jangan commit token ke repo; gunakan `.env.local` / secret manager

---

## 4. Endpoint KIPAPP (Known)

Dari [kipapp-scraping.md](./kipapp-scraping.md) dan payload sample:

| Endpoint | Method | Scope ingest | Query params (contoh) |
|----------|--------|--------------|------------------------|
| `/api/v1/timkerja/matriks` | GET | `tim_matriks` | `periodeid`, `wilayahid`, `unitkerjaid`, `timkerjaid` |
| `/api/v1/proyek` | GET | `proyek` | `periodeid`, `wilayahid`, `unitkerjaid`, `timkerjaid` |

### Endpoint discovery (TODO sebelum coding)

Endpoint berikut perlu di-capture via intercept sebelum implementasi:

- [ ] List semua tim kerja (tanpa filter tim spesifik)
- [ ] Detail proyek tunggal
- [ ] Capaian kinerja (jika ada endpoint terpisah)
- [ ] Master pegawai / jabatan (jika ada selain di matriks)
- [ ] Pagination behavior (apakah response di-paginate?)

**Prosedur discovery:** gunakan curl/Playwright di [kipapp-scraping.md](./kipapp-scraping.md), dokumentasikan response shape, tambahkan ke `kipapp.validation.ts`.

---

## 5. Arsitektur Komponen (Draft)

```mermaid
flowchart TB
  subgraph schedule [Scheduler]
    Cron[Vercel Cron / GH Actions / node-cron]
  end

  subgraph auth [Auth Layer]
    AuthProvider[KipappAuthProvider]
    CredentialStore[Encrypted Credential Store]
  end

  subgraph fetch [Fetch Layer]
    HttpClient[KipappHttpClient]
  end

  subgraph ingest [Ingest Layer - Plan A]
    Receive[ReceiveRawPayload]
    Raw[KipappRawPayload]
    Transform[TransformTimMatriks / TransformProyek]
    Domain[Entity Domain]
  end

  Cron --> AuthProvider
  AuthProvider --> CredentialStore
  Cron --> HttpClient
  AuthProvider --> HttpClient
  HttpClient -->|"GET /timkerja/matriks"| Receive
  HttpClient -->|"GET /proyek"| Receive
  Receive --> Raw
  Raw --> Transform
  Transform --> Domain
```

### 5.1 `KipappHttpClient` (draft interface)

```typescript
interface KipappHttpClientConfig {
  baseUrl: string;           // e.g. https://kipapp.bps.go.id
  getAccessToken: () => Promise<string>;
  rateLimitMs?: number;      // default 1000 (1 req/s)
  maxRetries?: number;       // default 3
}

interface KipappHttpClient {
  fetchTimMatriks(params: TimMatriksQuery): Promise<unknown>;
  fetchProyek(params: ProyekQuery): Promise<unknown>;
}
```

**Rate limiting:** 1 req/s dengan jitter, exponential backoff pada 429/5xx.

**Headers (dari intercept):**
- `Authorization: Bearer <jwt>`
- `Accept: application/json`
- Cookie `PHPSESSID`, `bps-secret` (jika diperlukan — dokumentasikan di env)

### 5.2 `SyncKipappJob` (draft use case)

```typescript
// Pseudocode
async function syncKipappJob(params: {
  scope: 'tim_matriks' | 'proyek' | 'full';
  periodeId: number;
  wilayahId: string;
  unitKerjaId: string;
  timKerjaId?: string;
}) {
  const token = await authProvider.getValidToken();
  const client = new KipappHttpClient({ getAccessToken: () => token });

  if (scope === 'tim_matriks' || scope === 'full') {
    const data = await client.fetchTimMatriks(params);
    await receiveRawPayload({ scope: 'tim_matriks', payload: data, source: 'api' });
    await transformTimMatriks(/* batchId */);
  }

  if (scope === 'proyek' || scope === 'full') {
    const data = await client.fetchProyek(params);
    await receiveRawPayload({ scope: 'proyek', payload: data, source: 'api' });
    await transformProyek(/* batchId */);
  }
}
```

Urutan: `tim_matriks` dulu, lalu `proyek` (sama dengan manual import Plan A).

---

## 6. Conflict Policy (Draft)

| Field / Entity | Source of truth | Catatan |
|----------------|-----------------|---------|
| Struktur tim, anggota, RK Ketua | **KIPAPP** | Overwrite kinara saat sync (by `kipapp_*` id) |
| Proyek metadata (nama, status, tanggal) | **KIPAPP** | Overwrite |
| ProyekPIC (primary + co-admin) | **KIPAPP** | Re-sync dari `pegawaiidketua` + `isadmin` |
| RKAnggota, AnggotaRKAnggota | **KIPAPP** | Re-sync membership |
| Aktivitas (task harian) | **Kinara** | Tidak di-sync dari KIPAPP (fitur kustom) |
| Bahan (library) | **Kinara** | Tidak di-sync dari KIPAPP |
| Kegiatan info fields (`lokasi`, dll.) | **Kinara** | Bisa di-enrich manual setelah proyek ter-import |
| Pegawai data non-KIPAPP (foto, role app) | **Kinara** | Merge: KIPAPP update jabatan/nama, kinara retain role/foto |

**Soft delete handling:** jika entity hilang dari payload KIPAPP terbaru, default **tidak auto-delete** di kinara (log warning). Follow-up: flag `lastSeenAt` untuk stale detection.

---

## 7. Scheduler Options

| Platform | Mekanisme | Cocok untuk |
|----------|-----------|-------------|
| Vercel Cron | `vercel.json` cron route | Production deploy di Vercel |
| GitHub Actions | `schedule:` workflow | Nightly sync, tidak butuh server always-on |
| `node-cron` | In-process scheduler | Self-hosted / Docker |

**Rekomendasi:** GitHub Actions untuk sync harian (off-peak), manual trigger via workflow_dispatch untuk on-demand.

### Contoh GitHub Actions (draft)

```yaml
# .github/workflows/kipapp-sync.yml (DRAFT - not implemented)
name: KIPAPP Sync
on:
  schedule:
    - cron: '0 2 * * *'  # 02:00 UTC daily
  workflow_dispatch:
    inputs:
      scope:
        description: 'tim_matriks | proyek | full'
        default: 'full'
jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm run kipapp:sync -- --scope=${{ inputs.scope || 'full' }}
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
          KIPAPP_JWT: ${{ secrets.KIPAPP_JWT }}
```

CLI script `npm run kipapp:sync` — **belum ada**, akan dibuat saat implementasi Plan B.

---

## 8. File Map (Tentative — saat implementasi)

| Aksi | Path |
|------|------|
| Create | `src/infrastructure/kipapp/KipappAuthProvider.ts` |
| Create | `src/infrastructure/kipapp/KipappHttpClient.ts` |
| Create | `src/infrastructure/kipapp/kipapp-auth-crypto.ts` |
| Create | `src/core/use-cases/integration/kipapp/SyncKipappJob.ts` |
| Create | `src/app/api/v1/integrations/kipapp/sync/route.ts` — manual trigger (PPK only) |
| Create | `scripts/kipapp-sync.ts` — CLI untuk cron/CI |
| Create | `.github/workflows/kipapp-sync.yml` (opsional) |
| Modify | `package.json` — script `kipapp:sync` |
| Modify | `GUIDE.md` — prosedur sync otomatis, rotasi token |
| Modify | `.env.example` — `KIPAPP_BASE_URL`, `KIPAPP_JWT`, `KIPAPP_AUTH_ENCRYPTION_KEY` |

**Schema tambahan (opsional Plan B):**

```prisma
model KipappAuthCredential {
  id             String    @id @default(uuid())
  scope          String    @default("default")
  encryptedToken String    @map("encrypted_token")
  expiresAt      DateTime? @map("expires_at")
  refreshedAt    DateTime? @map("refreshed_at")
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")
  @@unique([scope])
  @@map("kipapp_auth_credential")
}
```

---

## 9. Acceptance Criteria (Draft — akan diperjelas saat implementasi)

1. `npm run kipapp:sync -- --scope=tim_matriks` fetch dari API KIPAPP dan hasilnya identik dengan import manual `contoh_tim2.json` (entity counts match).
2. `npm run kipapp:sync -- --scope=proyek` setelah tim_matriks menghasilkan Proyek + ProyekPIC + RKAnggota seperti import manual `proyek.json`.
3. Token expired → job gagal dengan error jelas, batch status ERROR, tidak corrupt domain data.
4. Rate limit: tidak lebih dari 1 req/s ke KIPAPP (verifikasi via log timestamp).
5. Idempotent: run sync 2x dengan data sama → `skipped` count naik, tidak duplikat entity.
6. GitHub Actions workflow (jika dipakai) bisa di-trigger manual dan sukses dengan secrets terkonfigurasi.
7. `GUIDE.md` ter-update dengan prosedur setup auth + menjalankan sync.

---

## 10. Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| Token JWT expire tanpa notice | Monitor `expiresAt`, alert sebelum sync gagal |
| KIPAPP ubah response shape | Zod validation di `ReceiveRawPayload` → batch PARTIAL, raw payload tetap ada untuk replay setelah fix |
| KIPAPP rate limit / block IP | 1 req/s, exponential backoff, jangan parallel fetch |
| SSO policy melarang automation | Mulai manual JWT; eskalasi ke tim BPS untuk service account |
| Stale data (entity hilang di KIPAPP) | Tidak auto-delete; log warning; follow-up `lastSeenAt` |

---

## 11. TODO List (kosong — diisi saat tahap implementasi)

- [ ] Konfirmasi opsi auth dengan tim infra BPS
- [ ] Capture endpoint discovery (list tim, detail proyek, capaian)
- [ ] Implement `KipappAuthProvider` (opsi terpilih)
- [ ] Implement `KipappHttpClient` dengan retry + rate limit
- [ ] Implement `SyncKipappJob` use case
- [ ] API route manual trigger `/integrations/kipapp/sync`
- [ ] CLI script `npm run kipapp:sync`
- [ ] Scheduler (GitHub Actions atau Vercel cron)
- [ ] Tests: mock HTTP client, verify ingest pipeline reuse
- [ ] Update `GUIDE.md`, `.env.example`
- [ ] Dokumentasi conflict policy final di `ARCHITECTURE.md`

---

## 12. Referensi

- [Plan A — Integrasi Struktur Data](./2026-05-22-kipapp-structural-integration.md)
- [kipapp-scraping.md](./kipapp-scraping.md) — curl commands & sample responses
- [contoh_tim1.json](./contoh_tim1.json), [contoh_tim2.json](./contoh_tim2.json) — payload tim matriks
- [proyek.json](./proyek.json) — payload proyek
