-- Klien Sync API tim. Keunikan nama dan prefix kunci aktif: partial unique.
CREATE TABLE "sync_api_client" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "scopes" TEXT[] NOT NULL,
    "key_hash" TEXT NOT NULL,
    "key_prefix" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "sync_api_client_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sync_api_client_name_active_key" ON "sync_api_client" ("name") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "sync_api_client_key_prefix_active_key" ON "sync_api_client" ("key_prefix") WHERE "deleted_at" IS NULL;
