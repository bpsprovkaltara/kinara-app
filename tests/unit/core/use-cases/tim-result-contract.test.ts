import { describe, expect, it } from "vitest";
import { CreateTimUseCase } from "@/core/use-cases/tim/CreateTim";
import { ListTimUseCase } from "@/core/use-cases/tim/ListTim";

describe("Tim use case Result contract", () => {
  const ikuRepoOK = { findById: async (id: string) => ({ id }) } as any;
  const pegawaiRepoOK = { findById: async (id: string) => ({ id }) } as any;

  it("CreateTim returns ok result on success", async () => {
    const repo = {
      create: async () => ({
        toJSON: () => ({ id: "tim-1" }),
      }),
    } as any;

    const useCase = new CreateTimUseCase(repo, ikuRepoOK, pegawaiRepoOK);
    const result = await useCase.execute({
      name: "Tim A",
      ikuIds: ["iku-1"],
      ketuaPegawaiId: "peg-1",
    });

    expect(result.ok).toBe(true);
    expect(result.success).toBe(true);
  });

  it("CreateTim returns err result when repository fails", async () => {
    const repo = {
      create: async () => {
        throw new Error("Failed to create tim");
      },
    } as any;

    const useCase = new CreateTimUseCase(repo, ikuRepoOK, pegawaiRepoOK);
    const result = await useCase.execute({
      name: "Tim A",
      ikuIds: ["iku-1"],
      ketuaPegawaiId: "peg-1",
    });

    expect(result.ok).toBe(false);
    expect(result.success).toBe(false);
    expect(result.error).toContain("Failed to create tim");
  });

  it("ListTim returns ok result on success", async () => {
    const repo = {
      findAll: async () => [],
      count: async () => 0,
    } as any;

    const useCase = new ListTimUseCase(repo);
    const result = await useCase.execute({ filters: {} });

    expect(result.ok).toBe(true);
    expect(result.success).toBe(true);
    expect(result.total).toBe(0);
  });
});
