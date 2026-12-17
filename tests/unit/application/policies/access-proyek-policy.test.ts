import { describe, expect, it } from 'bun:test';
import {
  evaluateProyekAccessPolicy,
  evaluateProyekEditAccessPolicy,
} from "@/application/policies/access-proyek-policy";

describe("evaluateProyekAccessPolicy", () => {
  it("allows admin", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "ADMIN_HR" }) },
    } as any;
    const decision = await evaluateProyekAccessPolicy(prisma, "a1", "rk-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isAdmin).toBe(true);
  });

  it("allows ketua tim via rkKetua", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      rKKetua: {
        findUnique: async () => ({
          tim: { anggota: [{ id: "m1" }] },
        }),
      },
    } as any;
    const decision = await evaluateProyekAccessPolicy(prisma, "ketua", "rk-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isKetua).toBe(true);
  });

  it("denies non-ketua", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      rKKetua: {
        findUnique: async () => ({ tim: { anggota: [] } }),
      },
    } as any;
    const decision = await evaluateProyekAccessPolicy(prisma, "other", "rk-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });

  it("denies missing rk ketua", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      rKKetua: { findUnique: async () => null },
    } as any;
    const decision = await evaluateProyekAccessPolicy(prisma, "p", "missing");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("RK Ketua not found");
  });
});

describe("evaluateProyekEditAccessPolicy", () => {
  it("allows ketua of proyek tim", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      proyek: {
        findUnique: async () => ({
          rkKetua: { tim: { anggota: [{ id: "m1" }] } },
        }),
      },
    } as any;
    const decision = await evaluateProyekEditAccessPolicy(prisma, "ketua", "proy-1");
    expect(decision.allowed).toBe(true);
  });

  it("denies missing proyek", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      proyek: { findUnique: async () => null },
    } as any;
    const decision = await evaluateProyekEditAccessPolicy(prisma, "p", "x");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Proyek not found");
  });
});
