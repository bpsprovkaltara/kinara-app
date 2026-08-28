import { describe, expect, it, vi } from "vitest";
import { evaluateBahanAccessPolicy } from "@/application/policies/access-bahan-policy";

function prismaWith(overrides: Record<string, unknown> = {}) {
  return {
    pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
    bahan: { findFirst: async () => null },
    ...overrides,
  } as any;
}

describe("evaluateBahanAccessPolicy", () => {
  it("allows admin (PPK) without querying bahan", async () => {
    const findFirst = vi.fn();
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PPK" }) },
      bahan: { findFirst },
    } as any;

    const decision = await evaluateBahanAccessPolicy(prisma, "admin-1", "user-admin", "b-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isAdmin).toBe(true);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("allows admin (ADMIN_HR) for bahan apapun", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "ADMIN_HR" }) },
      bahan: { findFirst: async () => null },
    } as any;

    const decision = await evaluateBahanAccessPolicy(prisma, "hr-1", "user-hr", "b-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isAdmin).toBe(true);
  });

  it("allows creator of PERSONAL bahan", async () => {
    const prisma = prismaWith({
      bahan: {
        findFirst: async () => ({
          createdById: "user-1",
          scope: "PERSONAL",
          timLinks: [],
        }),
      },
    });

    const decision = await evaluateBahanAccessPolicy(prisma, "pegawai-1", "user-1", "b-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isCreator: true, isAdmin: false });
  });

  it("denies non-creator of PERSONAL bahan", async () => {
    const prisma = prismaWith({
      bahan: {
        findFirst: async () => ({
          createdById: "user-1",
          scope: "PERSONAL",
          timLinks: [],
        }),
      },
    });

    const decision = await evaluateBahanAccessPolicy(prisma, "pegawai-lain", "user-lain", "b-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });

  it("allows creator of UNIT bahan", async () => {
    const prisma = prismaWith({
      bahan: {
        findFirst: async () => ({
          createdById: "user-1",
          scope: "UNIT",
          timLinks: [],
        }),
      },
    });

    const decision = await evaluateBahanAccessPolicy(prisma, "pegawai-1", "user-1", "b-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isCreator).toBe(true);
  });

  it("allows active member of a linked tim for UNIT bahan", async () => {
    const prisma = prismaWith({
      bahan: {
        findFirst: async () => ({
          createdById: "user-creator",
          scope: "UNIT",
          timLinks: [
            { tim: { anggota: [] } },
            { tim: { anggota: [{ id: "anggota-tim-1" }] } },
          ],
        }),
      },
    });

    const decision = await evaluateBahanAccessPolicy(prisma, "pegawai-anggota", "user-anggota", "b-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isCreator: false, isAdmin: false });
  });

  it("denies outsider for UNIT bahan tanpa keanggotaan tim ter-link", async () => {
    const prisma = prismaWith({
      bahan: {
        findFirst: async () => ({
          createdById: "user-creator",
          scope: "UNIT",
          timLinks: [{ tim: { anggota: [] } }],
        }),
      },
    });

    const decision = await evaluateBahanAccessPolicy(prisma, "pegawai-outside", "user-outside", "b-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });

  it("denies when bahan missing or soft-deleted (findFirst resolves null)", async () => {
    const prisma = prismaWith({
      bahan: { findFirst: async () => null },
    });

    const decision = await evaluateBahanAccessPolicy(prisma, "pegawai-1", "user-1", "b-hilang");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Bahan not found");
  });

  it("does not grant access via tim yang ter-soft-delete (timLinks terfilter)", async () => {
    // Tim ter-soft-delete terfilter di query, sehingga timLinks hasil kosong.
    const prisma = prismaWith({
      bahan: {
        findFirst: async () => ({
          createdById: "user-creator",
          scope: "UNIT",
          timLinks: [],
        }),
      },
    });

    const decision = await evaluateBahanAccessPolicy(prisma, "pegawai-anggota", "user-anggota", "b-1");
    expect(decision.allowed).toBe(false);
  });

  it("filters soft-deleted bahan, tim, dan keanggotaan di traversal", async () => {
    const findFirst = vi.fn(async () => null);
    const prisma = prismaWith({ bahan: { findFirst } });

    await evaluateBahanAccessPolicy(prisma, "pegawai-1", "user-1", "b-1");

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: "b-1", deletedAt: null },
      select: {
        createdById: true,
        scope: true,
        timLinks: {
          where: { tim: { deletedAt: null } },
          select: {
            tim: {
              select: {
                anggota: {
                  where: { pegawaiId: "pegawai-1", deletedAt: null },
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    });
  });
});
