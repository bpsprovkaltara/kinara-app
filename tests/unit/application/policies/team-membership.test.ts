import { describe, expect, it } from "bun:test";
import {
  getMemberTimIds,
  getTimIdFromRKAnggota,
  isKetuaTim,
} from "@/application/policies/team-membership";

describe("isKetuaTim", () => {
  it("true when membership ketua exists", async () => {
    const prisma = {
      anggotaTim: { findFirst: async () => ({ id: "m1" }) },
    } as any;
    await expect(isKetuaTim(prisma, "p1", "tim-1")).resolves.toBe(true);
  });

  it("false when not ketua", async () => {
    const prisma = {
      anggotaTim: { findFirst: async () => null },
    } as any;
    await expect(isKetuaTim(prisma, "p1", "tim-1")).resolves.toBe(false);
  });
});

describe("getMemberTimIds", () => {
  it("maps tim ids from memberships", async () => {
    const prisma = {
      anggotaTim: {
        findMany: async () => [{ timId: "t1" }, { timId: "t2" }],
      },
    } as any;
    await expect(getMemberTimIds(prisma, "p1")).resolves.toEqual(["t1", "t2"]);
  });
});

describe("getTimIdFromRKAnggota", () => {
  it("walks hierarchy to timId", async () => {
    const prisma = {
      rKAnggota: {
        findUnique: async () => ({
          proyek: { rkKetua: { timId: "tim-99" } },
        }),
      },
    } as any;
    await expect(getTimIdFromRKAnggota(prisma, "rka-1")).resolves.toBe("tim-99");
  });

  it("null when missing", async () => {
    const prisma = {
      rKAnggota: { findUnique: async () => null },
    } as any;
    await expect(getTimIdFromRKAnggota(prisma, "x")).resolves.toBeNull();
  });
});
