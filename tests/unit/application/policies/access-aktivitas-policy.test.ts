import { describe, expect, it, vi } from "bun:test";
import {
  evaluateAktivitasAccessPolicy,
  evaluateAktivitasQuickStatusAccess,
  resolveCreateAktivitasOwner,
  assertDueDateWithinSiklus,
  evaluateCreateAktivitasAccess,
} from "@/application/policies/access-aktivitas-policy";

describe("evaluateAktivitasAccessPolicy", () => {
  it("allows admin without hierarchy check", async () => {
    const prisma = {
      pegawai: { findUnique: async () => ({ role: "KEPALA" }) },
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
          tautanRkSkp: [],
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
          tautanRkSkp: [],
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
          tautanRkSkp: [],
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
  const unlinkedRow = { rkAnggotaId: null, tautanRkSkp: [] as { id: string }[], pegawaiId: "owner-1", rkAnggota: null };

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

  it("tertaut ke RK SKP: hanya pemilik; ketua dari tim pemilik ditolak tanpa memeriksa keanggotaan", async () => {
    const row = { ...unlinkedRow, tautanRkSkp: [{ id: "tautan-1" }] };
    expect((await evaluateAktivitasAccessPolicy(prismaFor(row), "owner-1", "akt-1")).allowed).toBe(true);
    const prisma = prismaFor(row, { id: "membership-1" });
    expect((await evaluateAktivitasAccessPolicy(prisma, "ketua-1", "akt-1")).allowed).toBe(false);
    expect(prisma.anggotaTim.findFirst).not.toHaveBeenCalled();
  });

  it("menolak ketua tim lain dan pegawai lain", async () => {
    const decision = await evaluateAktivitasAccessPolicy(prismaFor(unlinkedRow, null), "ketua-lain", "akt-1");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });

  it("RK diarsipkan: pemilik via pegawaiId tetap diizinkan", async () => {
    const archivedRow = {
      rkAnggotaId: "rk-1",
      tautanRkSkp: [],
      pegawaiId: "owner-1",
      rkAnggota: { deletedAt: new Date(), anggota: [], proyek: { rkKetua: { tim: { anggota: [] } } } },
    };
    const decision = await evaluateAktivitasAccessPolicy(prismaFor(archivedRow), "owner-1", "akt-1");
    expect(decision.allowed).toBe(true);
  });

  it("RK diarsipkan (perlu tautan ulang): anggota RK lama tetap diizinkan", async () => {
    const archivedRow = {
      rkAnggotaId: "rk-1",
      tautanRkSkp: [],
      pegawaiId: null,
      rkAnggota: {
        deletedAt: new Date(),
        anggota: [{ pegawaiId: "anggota-lama" }],
        proyek: { rkKetua: { tim: { anggota: [{ pegawaiId: "ketua-lama", isKetua: true }] } } },
      },
    };
    expect((await evaluateAktivitasAccessPolicy(prismaFor(archivedRow), "anggota-lama", "akt-1")).allowed).toBe(true);
  });

  it("RK diarsipkan (perlu tautan ulang): ketua tim lama pada graf RK tidak otomatis diizinkan", async () => {
    const archivedRow = {
      rkAnggotaId: "rk-1",
      tautanRkSkp: [],
      pegawaiId: null,
      rkAnggota: {
        deletedAt: new Date(),
        anggota: [{ pegawaiId: "anggota-lama" }],
        proyek: { rkKetua: { tim: { anggota: [{ pegawaiId: "ketua-lama", isKetua: true }] } } },
      },
    };
    expect((await evaluateAktivitasAccessPolicy(prismaFor(archivedRow), "ketua-lama", "akt-1")).allowed).toBe(false);
  });

  it("RK diarsipkan (perlu tautan ulang): ketua tim aktif pemilik diizinkan", async () => {
    const archivedRow = {
      rkAnggotaId: "rk-1",
      tautanRkSkp: [],
      pegawaiId: "owner-1",
      rkAnggota: {
        deletedAt: new Date(),
        anggota: [{ pegawaiId: "anggota-lama" }],
        proyek: { rkKetua: { tim: { anggota: [{ pegawaiId: "ketua-lama", isKetua: true }] } } },
      },
    };
    const prisma = prismaFor(archivedRow, { id: "membership-1" });
    expect((await evaluateAktivitasAccessPolicy(prisma, "ketua-aktif", "akt-1")).allowed).toBe(true);
  });

  it("aktivitas tertaut tidak memakai pegawaiId untuk otorisasi", async () => {
    const linkedRow = {
      rkAnggotaId: "rk-1",
      tautanRkSkp: [],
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

  it.each(["AKTIF", "CUTI"])("mengizinkan pemilik %s", async (status) => {
    const row = { rkAnggotaId: null, pegawaiId: "owner-1", pegawai: { status, deletedAt: null }, rkAnggota: null };
    expect((await evaluateAktivitasQuickStatusAccess(prismaFor(row), "owner-1", "akt-1")).allowed).toBe(true);
  });

  it("menolak pemilik yang tidak bisa login", async () => {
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
    const prisma = prismaFor("UMUM", { id: "t-1" });
    expect(await resolveCreateAktivitasOwner(prisma, "admin-1", "t-1")).toBe("t-1");
    expect(prisma.pegawai.findFirst).toHaveBeenCalledWith({
      where: { id: "t-1", deletedAt: null, status: "AKTIF" },
      select: { id: true },
    });
  });

  it("admin menyebut pegawai tidak ada/tidak aktif → NotFoundError", async () => {
    await expect(resolveCreateAktivitasOwner(prismaFor("KEPALA", null), "admin-1", "t-x")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("evaluateAktivitasAccessPolicy — tidak ditemukan dan data tak lengkap", () => {
  it("aktivitas tidak ditemukan; pegawai tanpa role bukan admin", async () => {
    const prisma = { pegawai: { findUnique: async () => null }, aktivitas: { findUnique: async () => null } } as any;
    expect(await evaluateAktivitasAccessPolicy(prisma, "x", "a1")).toEqual({ allowed: false, reason: "Aktivitas not found" });
  });

  it("aktivitas tertaut dengan proyek tanpa RK Ketua → hanya pemilik RK", async () => {
    const aktivitas = { rkAnggotaId: "rk1", tautanRkSkp: [], pegawaiId: null, rkAnggota: { deletedAt: null, anggota: [], proyek: { rkKetua: null } } };
    const prisma = { pegawai: { findUnique: async () => ({ role: "PEGAWAI" }) }, aktivitas: { findUnique: async () => aktivitas } } as any;
    expect(await evaluateAktivitasAccessPolicy(prisma, "p", "a1")).toMatchObject({ allowed: false, reason: "Forbidden" });
  });
});

describe("evaluateAktivitasQuickStatusAccess — RK tanpa data anggota", () => {
  it("rkAnggota null pada aktivitas tertaut → ditolak", async () => {
    const prisma = { aktivitas: { findFirst: async () => ({ rkAnggotaId: "rk1", pegawaiId: "p", pegawai: null, rkAnggota: null }) } } as any;
    expect(await evaluateAktivitasQuickStatusAccess(prisma, "p", "a1")).toMatchObject({ allowed: false, reason: "Forbidden" });
  });
});

describe("assertDueDateWithinSiklus", () => {
  const prismaWith = (siklus: unknown) => ({ siklusPenugasan: { findFirst: async () => siklus } }) as any;
  const siklus = { startDate: new Date("2026-11-01T00:00:00Z"), endDate: new Date("2026-11-30T00:00:00Z") };

  it("siklus tidak ada → NotFoundError", async () => {
    await expect(assertDueDateWithinSiklus(prismaWith(null), "s1", "2026-11-10")).rejects.toThrow("Siklus penugasan tidak ditemukan");
  });

  it("dueDate tidak valid → ValidationError", async () => {
    await expect(assertDueDateWithinSiklus(prismaWith(siklus), "s1", "bukan-tanggal")).rejects.toThrow("Format dueDate tidak valid");
  });

  it("menerima tanggal batas dan menolak di luar rentang", async () => {
    await expect(assertDueDateWithinSiklus(prismaWith(siklus), "s1", "2026-11-01")).resolves.toBeUndefined();
    await expect(assertDueDateWithinSiklus(prismaWith(siklus), "s1", "2026-11-30")).resolves.toBeUndefined();
    await expect(assertDueDateWithinSiklus(prismaWith(siklus), "s1", "2026-10-31")).rejects.toThrow("rentang siklus");
    await expect(assertDueDateWithinSiklus(prismaWith(siklus), "s1", "2026-12-01")).rejects.toThrow("rentang siklus");
  });
});

describe("evaluateCreateAktivitasAccess", () => {
  const prismaWith = (role: string | null, rkAnggota: unknown) => ({
    pegawai: { findUnique: async () => (role ? { role } : null) },
    rKAnggota: { findUnique: async () => rkAnggota },
  }) as any;
  const rk = (anggota: string[], tim: Array<{ pegawaiId: string; isKetua: boolean }>) => ({
    anggota: anggota.map((pegawaiId) => ({ pegawaiId })),
    proyek: { rkKetua: { tim: { anggota: tim } } },
  });

  it("admin lolos tanpa membaca RK", async () => {
    expect(await evaluateCreateAktivitasAccess(prismaWith("KEPALA", null), "a", "rk1")).toMatchObject({ allowed: true, context: { isAdmin: true } });
  });

  it("RK tidak ditemukan", async () => {
    expect(await evaluateCreateAktivitasAccess(prismaWith(null, null), "x", "rk1")).toEqual({ allowed: false, reason: "RK Anggota not found" });
  });

  it("anggota RK dan ketua tim lolos; anggota tim non-ketua ditolak", async () => {
    expect(await evaluateCreateAktivitasAccess(prismaWith("PEGAWAI", rk(["p"], [])), "p", "rk1")).toMatchObject({ allowed: true, context: { isOwner: true } });
    expect(await evaluateCreateAktivitasAccess(prismaWith("PEGAWAI", rk([], [{ pegawaiId: "p", isKetua: true }])), "p", "rk1")).toMatchObject({ allowed: true, context: { isKetua: true } });
    expect(await evaluateCreateAktivitasAccess(prismaWith("PEGAWAI", rk([], [{ pegawaiId: "p", isKetua: false }])), "p", "rk1")).toMatchObject({ allowed: false, reason: "Forbidden" });
  });
});
