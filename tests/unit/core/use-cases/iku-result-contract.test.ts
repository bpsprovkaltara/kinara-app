import { describe, expect, it } from "bun:test";
import { CreateIKUUseCase } from "@/core/use-cases/iku/CreateIKU";
import { ListIKUUseCase } from "@/core/use-cases/iku/ListIKU";

describe("IKU use case Result contract", () => {
  it("CreateIKU returns ok result on success", async () => {
    const repo = {
      codeExists: async () => false,
      create: async () => ({
        toJSON: () => ({ id: "iku-1" }),
      }),
    } as any;

    const useCase = new CreateIKUUseCase(repo);
    const result = await useCase.execute({
      periodeId: "per-1",
      name: "IKU A",
      target: 80,
    });

    expect(result.ok).toBe(true);
    expect(result.ok).toBe(true);
  });

  it("CreateIKU returns err result on conflict", async () => {
    const repo = {
      codeExists: async () => true,
    } as any;

    const useCase = new CreateIKUUseCase(repo);
    const result = await useCase.execute({
      periodeId: "per-1",
      code: "IKU-01",
      name: "IKU A",
      target: 80,
    });

    expect(result.ok).toBe(false);
    expect(result.ok).toBe(false);
    expect(result.error.message).toContain("already exists");
  });

  it("ListIKU returns ok result on success", async () => {
    const repo = {
      findAll: async () => [],
      count: async () => 0,
    } as any;

    const useCase = new ListIKUUseCase(repo);
    const result = await useCase.execute({ filters: {} });

    expect(result.ok).toBe(true);
    expect(result.ok).toBe(true);
    expect(result.value.total).toBe(0);
  });
});
