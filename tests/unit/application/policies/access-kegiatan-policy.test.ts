import { describe, expect, it } from "bun:test";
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
        findUnique: async () => ({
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
        findUnique: async () => ({
          rkKetua: { tim: { anggota: [] } },
        }),
      },
    } as any;
    const decision = await evaluateKegiatanAccessPolicy(prisma, "other", "proy-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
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

describe("evaluateKegiatanAccessPolicy — tolak", () => {
  it("proyek tidak ditemukan dan pegawai tanpa role", async () => {
    const prisma = { pegawai: { findUnique: async () => null }, proyek: { findUnique: async () => null } } as any;
    expect(await evaluateKegiatanAccessPolicy(prisma, "x", "proy-1")).toEqual({ allowed: false, reason: "Proyek not found" });
  });

  it("proyek tanpa RK Ketua → bukan anggota", async () => {
    const prisma = { pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) }, proyek: { findUnique: async () => ({ rkKetua: null }) } } as any;
    expect(await evaluateKegiatanAccessPolicy(prisma, "x", "proy-1")).toMatchObject({ allowed: false, reason: "Forbidden", context: { isMember: false } });
  });
});

describe("evaluateKegiatanEditAccessPolicy", () => {
  const prismaWith = (role: string | null, kegiatan: unknown) => ({
    pegawai: { findUnique: async () => (role ? { role } : null) },
    kegiatan: { findUnique: async () => kegiatan },
  }) as any;

  it("admin lolos tanpa membaca kegiatan", async () => {
    expect(await evaluateKegiatanEditAccessPolicy(prismaWith("ADMIN_HR", null), "a", "k1")).toMatchObject({ allowed: true, context: { isAdmin: true } });
  });

  it("kegiatan tidak ditemukan", async () => {
    expect(await evaluateKegiatanEditAccessPolicy(prismaWith(null, null), "x", "k1")).toEqual({ allowed: false, reason: "Kegiatan not found" });
  });

  it("anggota tim lolos, non-anggota dan kegiatan tanpa proyek ditolak", async () => {
    const member = { proyek: { rkKetua: { tim: { anggota: [{ id: "a" }] } } } };
    expect(await evaluateKegiatanEditAccessPolicy(prismaWith("PEGAWAI", member), "p", "k1")).toMatchObject({ allowed: true, context: { isMember: true, isAdmin: false } });
    const outsider = { proyek: { rkKetua: { tim: { anggota: [] } } } };
    expect(await evaluateKegiatanEditAccessPolicy(prismaWith("PEGAWAI", outsider), "p", "k1")).toMatchObject({ allowed: false, reason: "Forbidden" });
    expect(await evaluateKegiatanEditAccessPolicy(prismaWith("PEGAWAI", { proyek: null }), "p", "k1")).toMatchObject({ allowed: false });
  });
});
