import { describe, expect, it } from "vitest";
import { evaluateTaskItemAccessPolicy } from "@/application/policies/access-task-item-policy";

describe("evaluateTaskItemAccessPolicy", () => {
  it("allows owner", async () => {
    const prisma = {
      taskItem: {
        findUnique: async () => ({
          rkAnggota: {
            pegawaiId: "pegawai-owner",
            proyek: { rkKetua: { tim: { anggota: [] } } },
          },
        }),
      },
    } as any;

    const decision = await evaluateTaskItemAccessPolicy(
      prisma,
      "pegawai-owner",
      "task-1",
    );

    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isOwner: true, isKetua: false });
  });

  it("allows ketua tim", async () => {
    const prisma = {
      taskItem: {
        findUnique: async () => ({
          rkAnggota: {
            pegawaiId: "pegawai-member",
            proyek: { rkKetua: { tim: { anggota: [{ id: "ang-1" }] } } },
          },
        }),
      },
    } as any;

    const decision = await evaluateTaskItemAccessPolicy(
      prisma,
      "pegawai-ketua",
      "task-1",
    );

    expect(decision.allowed).toBe(true);
    expect(decision.context).toMatchObject({ isOwner: false, isKetua: true });
  });

  it("denies non owner and non ketua", async () => {
    const prisma = {
      taskItem: {
        findUnique: async () => ({
          rkAnggota: {
            pegawaiId: "pegawai-member",
            proyek: { rkKetua: { tim: { anggota: [] } } },
          },
        }),
      },
    } as any;

    const decision = await evaluateTaskItemAccessPolicy(
      prisma,
      "pegawai-other",
      "task-1",
    );

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Forbidden");
  });

  it("denies missing resource", async () => {
    const prisma = {
      taskItem: {
        findUnique: async () => null,
      },
    } as any;

    const decision = await evaluateTaskItemAccessPolicy(
      prisma,
      "pegawai-other",
      "task-missing",
    );

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("Task item not found");
  });
});
