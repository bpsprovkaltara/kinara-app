-- Satu akun Google hanya boleh dipegang satu koneksi Drive aktif, termasuk yang berstatus ERROR.
BEGIN;

-- Container lama masih melayani saat migrasi berjalan; kunci mencegah duplikat baru sebelum indeks jadi.
LOCK TABLE "google_drive_connection" IN SHARE ROW EXCLUSIVE MODE;

-- Akun bersama: koneksi terbaru bertahan. Yang lain ditutup hanya di Kinara, karena mencabutnya
-- di Google ikut memutus koneksi yang bertahan.
UPDATE "google_drive_connection" AS c
SET "deleted_at" = CURRENT_TIMESTAMP,
    "revoked_at" = CURRENT_TIMESTAMP,
    "updated_at" = CURRENT_TIMESTAMP,
    "refresh_token_encrypted" = NULL
FROM (
    SELECT "id",
           ROW_NUMBER() OVER (
               PARTITION BY "google_sub"
               ORDER BY "connected_at" DESC, "created_at" DESC, "id" DESC
           ) AS urutan
    FROM "google_drive_connection"
    WHERE "deleted_at" IS NULL
) AS r
WHERE r."id" = c."id" AND r.urutan > 1;

CREATE UNIQUE INDEX "google_drive_connection_google_sub_active_key"
    ON "google_drive_connection"("google_sub")
    WHERE "deleted_at" IS NULL;

COMMIT;
