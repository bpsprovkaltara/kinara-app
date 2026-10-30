-- bahan.created_by_id seharusnya ID Pegawai (filter PERSONAL dan policy bahan
-- membandingkan dengan pegawaiId), tetapi POST /api/v1/bahan dan seed demo
-- dulu mengisinya dengan ID User. Petakan baris lama lewat pegawai.user_id.
-- Baris yang sudah berisi ID Pegawai, NULL, atau user tanpa pegawai tidak disentuh.
-- Tanpa perubahan skema; aman dijalankan ulang (idempoten).
UPDATE "bahan" AS b
SET "created_by_id" = p."id"
FROM "pegawai" AS p
WHERE p."user_id" = b."created_by_id"
  AND NOT EXISTS (SELECT 1 FROM "pegawai" AS q WHERE q."id" = b."created_by_id");
