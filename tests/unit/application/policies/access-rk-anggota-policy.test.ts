import { describe, expect, it } from "vitest";
import { evaluateRKAnggotaAccessPolicy } from "@/application/policies/access-rk-anggota-policy";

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
