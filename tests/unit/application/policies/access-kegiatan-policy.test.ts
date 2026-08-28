import { describe, expect, it } from "vitest";
import {
  evaluateKegiatanAccessPolicy,
  evaluateKegiatanEditAccessPolicy,
  getKegiatanProyekId,
} from "@/application/policies/access-kegiatan-policy";

describe("evaluateKegiatanAccessPolicy", () => {
  it("allows admin", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PPK" }) },
    } as any;
    const decision = await evaluateKegiatanAccessPolicy(prisma, "a", "proy-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isAdmin).toBe(true);
  });

  it("allows tim member", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      proyek: {
        findFirst: async () => ({
          rkKetua: { tim: { anggota: [{ id: "m1" }] } },
        }),
      },
    } as any;
    const decision = await evaluateKegiatanAccessPolicy(prisma, "member", "proy-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isMember).toBe(true);
  });

  it("denies non-member", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      proyek: {
        findFirst: async () => ({
          rkKetua: { tim: { anggota: [] } },
        }),
      },
    } as any;
    const decision = await evaluateKegiatanAccessPolicy(prisma, "other", "proy-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });

  it("denies when proyek chain is soft-deleted (findFirst resolves null)", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      proyek: { findFirst: async () => null },
    } as any;
    const decision = await evaluateKegiatanAccessPolicy(prisma, "member", "proy-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Proyek not found");
  });
});

describe("evaluateKegiatanEditAccessPolicy", () => {
  it("allows tim member via kegiatan chain", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      kegiatan: {
        findFirst: async () => ({
          proyek: { rkKetua: { tim: { anggota: [{ id: "m1" }] } } },
        }),
      },
    } as any;
    const decision = await evaluateKegiatanEditAccessPolicy(prisma, "member", "keg-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isMember).toBe(true);
  });

  it("denies when kegiatan chain is soft-deleted (findFirst resolves null)", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      kegiatan: { findFirst: async () => null },
    } as any;
    const decision = await evaluateKegiatanEditAccessPolicy(prisma, "member", "keg-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Kegiatan not found");
  });
});

describe("getKegiatanProyekId", () => {
  it("returns proyekId for active kegiatan", async () => {
    const prisma = {
      kegiatan: {
        findFirst: async () => ({ proyekId: "proy-99" }),
      },
    } as any;
    await expect(getKegiatanProyekId(prisma, "keg-1")).resolves.toBe("proy-99");
  });

  it("returns null when missing", async () => {
    const prisma = {
      kegiatan: { findFirst: async () => null },
    } as any;
    await expect(getKegiatanProyekId(prisma, "x")).resolves.toBeNull();
  });
});
