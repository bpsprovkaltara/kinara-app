-- Feed "changes" keanggotaan tim jalur manual + ubah status (issue #56).
-- Counter singleton tanpa baris seed: pemanggil UPSERT (INSERT ... ON CONFLICT
-- DO UPDATE) sehingga baris pertama dibuat sendiri saat mutasi pertama kali
-- terjadi, dan tabel boleh kosong (termasuk setelah cleanup test) tanpa error.
CREATE TYPE "SyncTimMembershipChangeType" AS ENUM ('TAMBAH', 'KELUAR', 'UBAH_PERAN', 'UBAH_STATUS');

CREATE TABLE "sync_tim_membership_change_cursor" (
    "id" INTEGER NOT NULL,
    "value" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "sync_tim_membership_change_cursor_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sync_tim_membership_change" (
    "id" TEXT NOT NULL,
    "cursor" BIGINT NOT NULL,
    "anggota_tim_id" TEXT NOT NULL,
    "tim_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "change_type" "SyncTimMembershipChangeType" NOT NULL,
    "state" JSONB NOT NULL,
    "occurred_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_tim_membership_change_pkey" PRIMARY KEY ("id")
);

-- Keunikan kursor (dijaga aplikasi lewat UPSERT counter ber-lock baris) dan
-- indeks urutan untuk query keyset "WHERE cursor > checkpoint ORDER BY cursor".
CREATE UNIQUE INDEX "sync_tim_membership_change_cursor_key" ON "sync_tim_membership_change" ("cursor");
CREATE INDEX "sync_tim_membership_change_anggota_tim_id_idx" ON "sync_tim_membership_change" ("anggota_tim_id");

-- AnggotaTim tidak pernah hard-delete (soft delete invariant) di jalur
-- aplikasi; CASCADE di sini hanya relevan untuk cleanup test DB uji yang
-- memang hard-delete seluruh baris antar file test.
ALTER TABLE "sync_tim_membership_change"
  ADD CONSTRAINT "sync_tim_membership_change_anggota_tim_id_fkey"
  FOREIGN KEY ("anggota_tim_id") REFERENCES "anggota_tim"("id") ON DELETE CASCADE ON UPDATE CASCADE;
