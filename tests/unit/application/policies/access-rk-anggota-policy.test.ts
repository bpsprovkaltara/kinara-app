import { describe, expect, it } from "bun:test";
import {
  evaluateRKAnggotaAccessPolicy,
  evaluateRKAnggotaCreateAccess,
  listAccessibleRKAnggotaIds,
} from "@/application/policies/access-rk-anggota-policy";

describe("evaluateRKAnggotaAccessPolicy", () => {
  it("allows owner (anggota M2M match)", async () => {
    const prisma = {
      pegawai: {
        findUnique: async () => ({ role: "PEGAWAI" }),
      },
      rKAnggota: {
        findUnique: async () => ({
          anggota: [{ id: "a-1" }],
          proyek: { rkKetua: { tim: { anggota: [] } } },
        }),
      },
    } as any;

    const decision = await evaluateRKAnggotaAccessPolicy(
      prisma,
      "pegawai-owner",
      "rk-1",
    );

    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isOwner: true, isKetua: false });
  });

  it("allows ketua tim", async () => {
    const prisma = {
      pegawai: {
        findUnique: async () => ({ role: "PEGAWAI" }),
      },
      rKAnggota: {
        findUnique: async () => ({
          anggota: [],
          proyek: { rkKetua: { tim: { anggota: [{ id: "ang-1" }] } } },
        }),
      },
    } as any;

    const decision = await evaluateRKAnggotaAccessPolicy(
      prisma,
      "pegawai-ketua",
      "rk-1",
    );

    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isOwner: false, isKetua: true });
  });

  it("denies non owner and non ketua", async () => {
    const prisma = {
      pegawai: {
        findUnique: async () => ({ role: "PEGAWAI" }),
      },
      rKAnggota: {
        findUnique: async () => ({
          anggota: [],
          proyek: { rkKetua: { tim: { anggota: [] } } },
        }),
      },
    } as any;

    const decision = await evaluateRKAnggotaAccessPolicy(
      prisma,
      "pegawai-other",
      "rk-1",
    );

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });

  it("denies missing resource", async () => {
    const prisma = {
      pegawai: {
        findUnique: async () => ({ role: "PEGAWAI" }),
      },
      rKAnggota: {
        findUnique: async () => null,
      },
    } as any;

    const decision = await evaluateRKAnggotaAccessPolicy(
      prisma,
      "pegawai-other",
      "rk-missing",
    );

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("RK Anggota not found");
  });
});

describe("evaluateRKAnggotaAccessPolicy — admin dan relasi kosong", () => {
  it("Kepala/Bagian Umum lolos tanpa membaca RK Anggota", async () => {
    let rkRead = false;
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "UMUM" }) },
      rKAnggota: { findUnique: async () => { rkRead = true; return null; } },
    } as any;
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, "admin", "rk-1");
    expect(decision).toEqual({ allowed: true, context: { isOwner: true, isKetua: true, isAdmin: true } });
    expect(rkRead).toBe(false);
  });

  it("pegawai tidak ditemukan dan proyek tanpa tim ditolak", async () => {
    const prisma = {
      pegawai: { findUnique: async () => null },
      rKAnggota: { findUnique: async () => ({ anggota: [], proyek: null }) },
    } as any;
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, "x", "rk-1");
    expect(decision).toMatchObject({ allowed: false, reason: "Forbidden", context: { isAdmin: false } });
  });
});

describe("evaluateRKAnggotaCreateAccess", () => {
  const prismaWith = (proyek: unknown) => ({ proyek: { findUnique: async () => proyek } }) as any;
  const input = (overrides: Partial<{ pegawaiIds: string[]; isAdmin: boolean }>) => ({
    pegawaiId: "self", proyekId: "pr-1", pegawaiIds: ["other"], isAdmin: false, ...overrides,
  });

  it("admin: proyek ada → ok, tidak ada → not_found", async () => {
    expect(await evaluateRKAnggotaCreateAccess(prismaWith({ id: "pr-1" }), input({ isAdmin: true }))).toEqual({ ok: true });
    expect(await evaluateRKAnggotaCreateAccess(prismaWith(null), input({ isAdmin: true }))).toMatchObject({ ok: false, kind: "not_found" });
  });

  it("self-only: proyek ada → ok, tidak ada → not_found", async () => {
    expect(await evaluateRKAnggotaCreateAccess(prismaWith({ id: "pr-1" }), input({ pegawaiIds: ["self"] }))).toEqual({ ok: true });
    expect(await evaluateRKAnggotaCreateAccess(prismaWith(null), input({ pegawaiIds: ["self"] }))).toMatchObject({ ok: false, kind: "not_found" });
  });

  it("assign orang lain: wajib ketua tim pemilik proyek", async () => {
    expect(await evaluateRKAnggotaCreateAccess(prismaWith(null), input({}))).toMatchObject({ ok: false, kind: "not_found" });
    expect(await evaluateRKAnggotaCreateAccess(prismaWith({ rkKetua: { tim: { anggota: [{ id: "k" }] } } }), input({}))).toEqual({ ok: true });
    expect(await evaluateRKAnggotaCreateAccess(prismaWith({ rkKetua: null }), input({ pegawaiIds: ["self", "other"] })))
      .toMatchObject({ ok: false, kind: "forbidden" });
  });
});

describe("listAccessibleRKAnggotaIds", () => {
  const prismaWith = (memberships: Array<{ timId: string; isKetua: boolean }>) => {
    const calls: unknown[] = [];
    const prisma = {
      anggotaTim: { findMany: async () => memberships },
      rKAnggota: { findMany: async (args: unknown) => { calls.push(args); return [{ id: "rk-1" }]; } },
    } as any;
    return { prisma, calls };
  };

  it("tanpa keanggotaan tim → kosong tanpa query RK", async () => {
    const { prisma, calls } = prismaWith([]);
    expect(await listAccessibleRKAnggotaIds(prisma, "p1")).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it("ketua tim → semua RK Anggota pada timnya", async () => {
    const { prisma, calls } = prismaWith([{ timId: "t1", isKetua: true }, { timId: "t2", isKetua: false }]);
    expect(await listAccessibleRKAnggotaIds(prisma, "p1")).toEqual(["rk-1"]);
    expect(calls[0]).toMatchObject({ where: { proyek: { rkKetua: { timId: { in: ["t1", "t2"] } } }, deletedAt: null } });
  });

  it("anggota biasa → hanya RK yang menautkan dirinya", async () => {
    const { prisma, calls } = prismaWith([{ timId: "t1", isKetua: false }]);
    expect(await listAccessibleRKAnggotaIds(prisma, "p1")).toEqual(["rk-1"]);
    expect(calls[0]).toMatchObject({ where: { anggota: { some: { pegawaiId: "p1", deletedAt: null } }, deletedAt: null } });
  });
});
