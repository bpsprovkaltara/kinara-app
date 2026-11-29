# ADR 0005: Reprocess raw yang hilang membalas 404

Date: 2026-11-28
Status: Accepted

## Context

Issue #28. `POST /api/v1/integrations/kipapp/raw-payloads/[id]/reprocess` membalas 400 bila raw tidak ada, dengan status pipa `ERROR` dan pesan `Raw payload not found`. Raw yang sedang diproses sudah membalas 409.

Kontrak HTTP aplikasi memetakan sumber yang tidak ada ke 404, dan masukan tidak valid ke 400. Raw yang tidak ada bukan kegagalan validasi payload.

## Decision

Raw yang tidak ada pada reprocess membalas 404 `NOT_FOUND`.

Raw yang sedang diproses tetap 409. Hasil pipa `OK`, `PARTIAL`, dan `ERROR` untuk raw yang ada tidak berubah.

## Consequences

Easier:

- Klien dapat membedakan ID yang salah dari payload yang gagal diproses.

Harder:

- Pemanggil yang menganggap 400 sebagai "raw tidak ada" harus membaca 404.
