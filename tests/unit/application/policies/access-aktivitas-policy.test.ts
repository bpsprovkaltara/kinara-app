import { describe, expect, it, vi } from "vitest";
import {
  evaluateAktivitasAccessPolicy,
  evaluateAktivitasQuickStatusAccess,
  resolveCreateAktivitasOwner,
} from "@/application/policies/access-aktivitas-policy";

describe("evaluateAktivitasAccessPolicy", () => {
  it("allows admin without hierarchy check", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PPK" }) },
      aktivitas: { findUnique: async () => null },
    } as any;

    const decision = await evaluateAktivitasAccessPolicy(prisma, "admin-1", "akt-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isAdmin).toBe(true);
  });

  it("allows owner of RK Anggota", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      aktivitas: {
        findUnique: async () => ({
          rkAnggotaId: "rk-1",
          pegawaiId: null,
          rkAnggota: {
            anggota: [{ pegawaiId: "pegawai-owner" }],
            proyek: { rkKetua: { tim: { anggota: [] } } },
          },
        }),
      },
    } as any;

    const decision = await evaluateAktivitasAccessPolicy(
      prisma,
      "pegawai-owner",
      "akt-1",
    );
    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isOwner: true, isKetua: false });
  });

  it("allows ketua tim", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      aktivitas: {
        findUnique: async () => ({
          rkAnggotaId: "rk-1",
          pegawaiId: null,
          rkAnggota: {
            anggota: [],
            proyek: {
              rkKetua: {
                tim: { anggota: [{ pegawaiId: "pegawai-ketua", isKetua: true }] },
              },
            },
          },
        }),
      },
    } as any;

    const decision = await evaluateAktivitasAccessPolicy(
      prisma,
      "pegawai-ketua",
      "akt-1",
    );
    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isOwner: false, isKetua: true });
  });

  it("denies outsider", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      aktivitas: {
        findUnique: async () => ({
          rkAnggotaId: "rk-1",
          pegawaiId: null,
          rkAnggota: {
            anggota: [],
            proyek: { rkKetua: { tim: { anggota: [] } } },
          },
        }),
      },
    } as any;

    const decision = await evaluateAktivitasAccessPolicy(prisma, "other", "akt-1");
    expect(decision.allowed).toBe(false);
  });
});

describe('evaluateAktivitasQuickStatusAccess', () => {
  it('allows an active Pegawai with an active RK membership', async () => {
    const prisma = {
      aktivitas: {
        findFirst: async () => ({
          rkAnggota: { anggota: [{ pegawaiId: 'owner-1' }] },
        }),
      },
    } as any;

    const decision = await evaluateAktivitasQuickStatusAccess(prisma, 'owner-1', 'akt-1');

    expect(decision.allowed).toBe(true);
  });

  it('denies a ketua or admin who is not an active RK member', async () => {
    const prisma = {
      aktivitas: {
        findFirst: async () => ({ rkAnggota: { anggota: [] } }),
      },
    } as any;

    const decision = await evaluateAktivitasQuickStatusAccess(prisma, 'ketua-1', 'akt-1');

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe('Forbidden');
  });

  it('returns not-found semantics for a missing or deleted activity', async () => {
    const prisma = {
      aktivitas: { findFirst: async () => null },
    } as any;

    const decision = await evaluateAktivitasQuickStatusAccess(prisma, 'owner-1', 'missing');

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe('Aktivitas not found');
  });
});

describe("evaluateAktivitasAccessPolicy — aktivitas belum tertaut", () => {
  const unlinkedRow = { rkAnggotaId: null, pegawaiId: "owner-1", rkAnggota: null };

  function prismaFor(row: unknown, ketuaMembership: unknown = null) {
    return {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      aktivitas: { findUnique: async () => row },
      anggotaTim: { findFirst: vi.fn(async () => ketuaMembership) },
    } as any;
  }

  it("mengizinkan pemilik", async () => {
    const decision = await evaluateAktivitasAccessPolicy(prismaFor(unlinkedRow), "owner-1", "akt-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isOwner: true, isAdmin: false });
  });

  it("mengizinkan ketua dari tim tempat pemilik menjadi anggota", async () => {
    const prisma = prismaFor(unlinkedRow, { id: "membership-1" });
    const decision = await evaluateAktivitasAccessPolicy(prisma, "ketua-1", "akt-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isOwner: false, isKetua: true });
    expect(prisma.anggotaTim.findFirst).toHaveBeenCalledWith({
      where: {
        pegawaiId: "owner-1",
        deletedAt: null,
        tim: {
          deletedAt: null,
          anggota: { some: { pegawaiId: "ketua-1", isKetua: true, deletedAt: null } },
        },
      },
      select: { id: true },
    });
  });

  it("menolak ketua tim lain dan pegawai lain", async () => {
    const decision = await evaluateAktivitasAccessPolicy(prismaFor(unlinkedRow, null), "ketua-lain", "akt-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });

  it("RK diarsipkan: pemilik via pegawaiId tetap diizinkan", async () => {
    const archivedRow = {
      rkAnggotaId: "rk-1",
      pegawaiId: "owner-1",
      rkAnggota: { deletedAt: new Date(), anggota: [], proyek: { rkKetua: { tim: { anggota: [] } } } },
    };
    const decision = await evaluateAktivitasAccessPolicy(prismaFor(archivedRow), "owner-1", "akt-1");
    expect(decision.allowed).toBe(true);
  });

  it("RK diarsipkan: anggota dan ketua RK lama tetap diizinkan", async () => {
    const archivedRow = {
      rkAnggotaId: "rk-1",
      pegawaiId: null,
      rkAnggota: {
        deletedAt: new Date(),
        anggota: [{ pegawaiId: "anggota-lama" }],
        proyek: { rkKetua: { tim: { anggota: [{ pegawaiId: "ketua-lama", isKetua: true }] } } },
      },
    };
    expect((await evaluateAktivitasAccessPolicy(prismaFor(archivedRow), "anggota-lama", "akt-1")).allowed).toBe(true);
    expect((await evaluateAktivitasAccessPolicy(prismaFor(archivedRow), "ketua-lama", "akt-1")).allowed).toBe(true);
  });

  it("aktivitas tertaut tidak memakai pegawaiId untuk otorisasi", async () => {
    const linkedRow = {
      rkAnggotaId: "rk-1",
      pegawaiId: "pencatat",
      rkAnggota: { deletedAt: null, anggota: [], proyek: { rkKetua: { tim: { anggota: [] } } } },
    };
    expect((await evaluateAktivitasAccessPolicy(prismaFor(linkedRow), "pencatat", "akt-1")).allowed).toBe(false);
  });
});

describe("evaluateAktivitasQuickStatusAccess — aktivitas belum tertaut", () => {
  function prismaFor(row: unknown) {
    return { aktivitas: { findFirst: async () => row } } as any;
  }

  it("mengizinkan pemilik AKTIF", async () => {
    const row = { rkAnggotaId: null, pegawaiId: "owner-1", pegawai: { status: "AKTIF", deletedAt: null }, rkAnggota: null };
    expect((await evaluateAktivitasQuickStatusAccess(prismaFor(row), "owner-1", "akt-1")).allowed).toBe(true);
  });

  it("menolak pemilik yang tidak AKTIF", async () => {
    const row = { rkAnggotaId: null, pegawaiId: "owner-1", pegawai: { status: "NON_AKTIF", deletedAt: null }, rkAnggota: null };
    expect((await evaluateAktivitasQuickStatusAccess(prismaFor(row), "owner-1", "akt-1")).allowed).toBe(false);
  });

  it("menolak selain pemilik (ketua/admin tanpa bypass)", async () => {
    const row = { rkAnggotaId: null, pegawaiId: "owner-1", pegawai: { status: "AKTIF", deletedAt: null }, rkAnggota: null };
    const decision = await evaluateAktivitasQuickStatusAccess(prismaFor(row), "ketua-1", "akt-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });
});

describe("resolveCreateAktivitasOwner", () => {
  function prismaFor(role: string, target: unknown) {
    return {
      pegawai: {
        findUnique: async () => ({ role }),
        findFirst: vi.fn(async () => target),
      },
    } as any;
  }

  it("default dan menyebut diri sendiri → aktor", async () => {
    expect(await resolveCreateAktivitasOwner(prismaFor("PEGAWAI", null), "actor-1")).toBe("actor-1");
    expect(await resolveCreateAktivitasOwner(prismaFor("PEGAWAI", null), "actor-1", "actor-1")).toBe("actor-1");
  });

  it("non-admin menyebut pegawai lain → AuthorizationError", async () => {
    await expect(resolveCreateAktivitasOwner(prismaFor("PEGAWAI", { id: "t-1" }), "actor-1", "t-1")).rejects.toMatchObject({
      code: "AUTHORIZATION_ERROR",
    });
  });

  it("admin menyebut pegawai AKTIF → target", async () => {
    const prisma = prismaFor("ADMIN_HR", { id: "t-1" });
    expect(await resolveCreateAktivitasOwner(prisma, "admin-1", "t-1")).toBe("t-1");
    expect(prisma.pegawai.findFirst).toHaveBeenCalledWith({
      where: { id: "t-1", deletedAt: null, status: "AKTIF" },
      select: { id: true },
    });
  });

  it("admin menyebut pegawai tidak ada/tidak aktif → NotFoundError", async () => {
    await expect(resolveCreateAktivitasOwner(prismaFor("PPK", null), "admin-1", "t-x")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
