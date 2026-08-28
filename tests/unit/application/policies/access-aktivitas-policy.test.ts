import { describe, expect, it, vi } from "vitest";
import {
  evaluateAktivitasAccessPolicy,
  evaluateAktivitasQuickStatusAccess,
  evaluateCreateAktivitasAccess,
} from "@/application/policies/access-aktivitas-policy";

describe("evaluateAktivitasAccessPolicy", () => {
  it("allows admin without hierarchy check", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PPK" }) },
      aktivitas: { findFirst: async () => null },
    } as any;

    const decision = await evaluateAktivitasAccessPolicy(prisma, "admin-1", "akt-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context?.isAdmin).toBe(true);
  });

  it("allows owner of RK Anggota", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      aktivitas: {
        findFirst: async () => ({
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
        findFirst: async () => ({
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
        findFirst: async () => ({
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

  it("denies when parent chain is soft-deleted (findFirst resolves null)", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      aktivitas: { findFirst: async () => null },
    } as any;

    const decision = await evaluateAktivitasAccessPolicy(prisma, "pegawai-owner", "akt-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Aktivitas not found");
  });

  it("filters soft-deleted nodes along the traversal chain", async () => {
    const findFirst = vi.fn(async () => null);
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      aktivitas: { findFirst },
    } as any;

    await evaluateAktivitasAccessPolicy(prisma, "p1", "akt-1");
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "akt-1",
          deletedAt: null,
          rkAnggota: {
            deletedAt: null,
            proyek: { deletedAt: null, rkKetua: { deletedAt: null, tim: { deletedAt: null } } },
          },
        },
      }),
    );
  });
});

describe("evaluateCreateAktivitasAccess", () => {
  it("allows ketua tim of the RK Anggota tim", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      rKAnggota: {
        findFirst: async () => ({
          anggota: [],
          proyek: {
            rkKetua: {
              tim: { anggota: [{ pegawaiId: "pegawai-ketua", isKetua: true }] },
            },
          },
        }),
      },
    } as any;

    const decision = await evaluateCreateAktivitasAccess(prisma, "pegawai-ketua", "rka-1");
    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isKetua: true });
  });

  it("denies when RK Anggota chain is soft-deleted (findFirst resolves null)", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) },
      rKAnggota: { findFirst: async () => null },
    } as any;

    const decision = await evaluateCreateAktivitasAccess(prisma, "pegawai-ketua", "rka-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("RK Anggota not found");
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
