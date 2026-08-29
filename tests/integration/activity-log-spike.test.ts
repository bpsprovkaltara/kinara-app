/**
 * Integration test — spike ActivityLog prototype (ADR 0003) pada Pegawai.
 *
 * Membuktikan: (1) update mencatat diff field-level dengan actorId;
 * (2) field yang tidak berubah tidak dicatat; (3) soft delete mencatat satu
 * baris; (4) konsistensi in-tx — rollback transaksi menghapus log.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@/infrastructure/database/prisma/generated-client";
import { createTestHierarchy, cleanupTestData } from "../utils/test-helpers";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { writeActivityLog } from "@/infrastructure/audit/activity-log-writer";

const prisma = new PrismaClient();
let h: Awaited<ReturnType<typeof createTestHierarchy>>;

describe("activity log spike — pegawai", () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it("update dengan actorId mencatat diff field-level", async () => {
    const repo = new PrismaPegawaiRepository(prisma);

    await repo.update(h.pegawai.id, { jabatan: "Auditor Internal" }, h.user.id);

    const rows = await prisma.activityLog.findMany({
      where: { entityType: "pegawai", entityId: h.pegawai.id, verb: "pegawai.update" },
      orderBy: { createdAt: "asc" },
    });
    const jabatanRow = rows.find((r) => r.field === "jabatan");
    expect(jabatanRow).toBeDefined();
    expect(jabatanRow!.actorId).toBe(h.user.id);
    expect(jabatanRow!.oldValue).not.toBe("Auditor Internal");
    expect(jabatanRow!.newValue).toBe("Auditor Internal");
    // Hanya field yang benar-benar berubah yang dicatat.
    expect(rows.every((r) => r.field === "jabatan")).toBe(true);
  });

  it("rollback transaksi menghapus log (konsistensi in-tx)", async () => {
    const before = await prisma.activityLog.count({ where: { entityId: "pg-rollback-proof" } });

    await expect(
      prisma.$transaction(async (tx) => {
        await writeActivityLog(tx, {
          entityType: "pegawai",
          entityId: "pg-rollback-proof",
          actorId: h.user.id,
          verb: "pegawai.update",
          field: "role",
          oldValue: "A",
          newValue: "B",
        });
        throw new Error("simulasi kegagalan bisnis setelah audit ditulis");
      }),
    ).rejects.toThrow("simulasi kegagalan bisnis");

    const after = await prisma.activityLog.count({ where: { entityId: "pg-rollback-proof" } });
    expect(after).toBe(before);
  });

  it("softDelete dengan actorId mencatat satu baris pegawai.delete", async () => {
    const repo = new PrismaPegawaiRepository(prisma);

    await repo.softDelete(h.pegawai.id, h.user.id);

    const rows = await prisma.activityLog.findMany({
      where: { entityType: "pegawai", entityId: h.pegawai.id, verb: "pegawai.delete" },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].actorId).toBe(h.user.id);
    expect(rows[0].field).toBeNull();
  });
});
