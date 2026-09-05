# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are **pegawai** and **ketua tim** at BPS Kalimantan Utara. They open Kinara to plan team work, move tasks through views, attach bukti, close assignment cycles, and produce laporan bulanan.

Other roles exist and remain in the product: **PPK**, **Admin HR**, **Atasan**, and **Auditor**. They own indicators, pegawai records, imports, and oversight. When density, copy, or flow conflict, design for pegawai and ketua tim first.

## Product Purpose

Kinara is the internal BPS Kaltara system for tracking team work that is labeled with kinerja structure. Success is that a ketua and anggota can see, update, and evidence their work in one place without leaving the operational views.

The cascade IKU → Tim → RK Ketua → Proyek → Kegiatan / RK Anggota → Aktivitas exists so work stays attached to sasaran kinerja. It is supporting structure, not the job the primary user came to do.

## Positioning

Kinara is a **team work tracker with kinerja labels** — table, Kanban, Gantt, and calendar are the product. A generic to-do app could copy the views; it could not honestly attach those views to BPS pegawai accounts, SKP entities, and instansi integrations. A generic SKP suite could copy the cascade; it would not be Kinara if the daily work surfaces were secondary.

## Operating Context

- Internal BPS system, not a public product. Tagline in the running UI: “Kinerja Terencana Kaltara.” Footer claim: Badan Pusat Statistik, Sistem Manajemen Kinerja Internal.
- Daily ritual: login with a BPS account, open tim / proyek / kegiatan / aktivitas, update status, attach bukti, follow siklus penugasan (mingguan/bulanan), print laporan bulanan.
- Web app in this repository (`pnpm dev` → `http://localhost:3000`). Cookie session (NextAuth). A sibling Android client ([Kinara Mobile](../kinara-mobile)) uses bearer JWT and FCM; it is out of this product record’s design surface.
- Institutional plumbing: Menara syncs pegawai read-only; KIPAPP imports tim matriks and proyek. Local Kinara still owns role and atasan when Menara read-only is on.
- Seed demo accounts and unit kerja Kaltara live in `prisma/seeds/` — development fixtures, not customer proof.

## Capabilities and Constraints

Confirmed in this codebase:

- Hierarki kinerja: IKU, Tim (ketua/anggota), RK Ketua, Proyek, Kegiatan / RK Anggota, Aktivitas.
- Aktivitas multi-tampilan: tabel, Kanban, Gantt, kalender.
- Siklus penugasan periodik with scheduled release/close and cron penilaian.
- Laporan bulanan per pegawai, printable.
- Lampiran bukti with submit / review / verify.
- RBAC five roles (`PPK`, `ADMIN_HR`, `ATASAN`, `PEGAWAI`, `AUDITOR`); authorization is per-request policy, not UI hiding.
- Notifikasi in-app; FCM push to Android when configured.
- Integrasi Menara (GET-only) and KIPAPP (PPK/Admin HR).
- Soft delete; audit trail prototype on Pegawai (ADR 0003).

Constraints future work must preserve:

- UI copy and domain terms are Indonesian: IKU, RK, SKP, IKI JPT, pegawai, ketua, kegiatan, bukti. Technical identifiers stay English.
- Do not add password-reset, remember-me, public legal, testimonials, or marketing claims that the product does not implement.
- Do not treat this web app as native iOS/Android design language. Mobile remains a separate client.
- Pre-1.0 (`package.json` `0.1.0`); do not invent customers, benchmarks, or nationwide rollout.

Undecided (do not fill in): WCAG target; expansion beyond BPS Kaltara.

## Brand Commitments

- Name: **Kinara**.
- Voice: operational Indonesian, institutional, not promotional. Controls speak; the UI does not explain itself.
- Owner: Badan Pusat Statistik. Scope phrase: Kinerja Terencana Kaltara.
- Visual system is recorded separately in `docs/design/DESIGN.md`; this file does not own palette, type, or layout.

## Evidence on Hand

- Running product copy: login, dashboard routes, metadata title “Kinara — Sistem Manajemen Kinerja ASN”.
- Seed and plan fixtures: `prisma/seeds/`, `docs/plan/*.json`.
- Architecture and API docs under `docs/`. Design-system brief: `docs/design/DESIGN.md`.

Do not fabricate testimonials, press, customer names, screenshots of other instansi, or performance benchmarks.

## Product Principles

1. **Operators before administrators.** Pegawai and ketua tim complete work; PPK and HR configure the system around them.
2. **Work views are the product.** Table, Kanban, Gantt, and calendar carry the daily job. SKP entities label and constrain that work; they are not a pitch on every screen.
3. **Internal Kaltara, Indonesian terms.** Stay inside BPS Kalimantan Utara language and ritual. Do not genericize into a public SKP brand.
4. **No invented proof.** Only implemented capabilities and real fixtures. Absences stay absences.
5. **Authority is policy, not chrome.** Role differences are real; hiding a button is not authorization, and extra chrome is not a feature.
