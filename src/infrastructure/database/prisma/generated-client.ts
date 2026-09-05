/**
 * Barrel kompatibilitas: path impor lama `@/infrastructure/database/prisma/generated-client`
 * tetap hidup setelah migrasi ke generator `prisma-client` (Prisma 7) yang
 * menghasilkan modul `./generated/{client,enums,models}`.
 */
export * from "./generated/client";
