import { describe, expect, it } from 'bun:test';
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("IKU route architecture", () => {
  it("uses composition root on collection route", () => {
    const content = readFileSync(
      resolve(process.cwd(), "src/app/api/v1/iku/route.ts"),
      "utf-8",
    );

    expect(content).toContain("resolveCreateIKUUseCase");
    expect(content).toContain("resolveListIKUUseCase");
    expect(content).not.toContain("new PrismaIKURepository");
  });

  it("uses composition root on detail route", () => {
    const content = readFileSync(
      resolve(process.cwd(), "src/app/api/v1/iku/[id]/route.ts"),
      "utf-8",
    );

    expect(content).toContain("resolveGetIKUUseCase");
    expect(content).toContain("resolveUpdateIKUUseCase");
    expect(content).toContain("resolveDeleteIKUUseCase");
    expect(content).not.toContain("new PrismaIKURepository");
  });
});
