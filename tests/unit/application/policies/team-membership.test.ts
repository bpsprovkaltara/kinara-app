import { describe, expect, it } from "vitest";
import {
  getMemberTimIds,
  getTimIdFromAktivitas,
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
        findFirst: async () => ({
          proyek: { rkKetua: { timId: "tim-99" } },
        }),
      },
    } as any;
    await expect(getTimIdFromRKAnggota(prisma, "rka-1")).resolves.toBe("tim-99");
  });

  it("null when missing", async () => {
    const prisma = {
      rKAnggota: { findFirst: async () => null },
    } as any;
    await expect(getTimIdFromRKAnggota(prisma, "x")).resolves.toBeNull();
  });

  it("null when parent chain is soft-deleted (findFirst resolves null)", async () => {
    const prisma = {
      rKAnggota: { findFirst: async () => null },
    } as any;
    await expect(getTimIdFromRKAnggota(prisma, "rka-deleted")).resolves.toBeNull();
  });
});

describe("getTimIdFromAktivitas", () => {
  it("walks hierarchy to timId", async () => {
    const prisma = {
      aktivitas: {
        findFirst: async () => ({
          rkAnggota: { proyek: { rkKetua: { timId: "tim-77" } } },
        }),
      },
    } as any;
    await expect(getTimIdFromAktivitas(prisma, "akt-1")).resolves.toBe("tim-77");
  });

  it("null when aktivitas or parent chain is soft-deleted (findFirst resolves null)", async () => {
    const prisma = {
      aktivitas: { findFirst: async () => null },
    } as any;
    await expect(getTimIdFromAktivitas(prisma, "akt-deleted")).resolves.toBeNull();
  });
});
