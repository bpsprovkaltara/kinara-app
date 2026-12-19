import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Tim route architecture", () => {
  it("uses composition root on collection route", () => {
    const content = readFileSync(
      resolve(process.cwd(), "src/app/api/v1/tim/route.ts"),
      "utf-8",
    );

    expect(content).toContain("resolveCreateTimUseCase");
    expect(content).toContain("resolveListTimUseCase");
    expect(content).not.toContain("new PrismaTimRepository");
  });

  it("uses composition root on detail route", () => {
    const content = readFileSync(
      resolve(process.cwd(), "src/app/api/v1/tim/[id]/route.ts"),
      "utf-8",
    );

    expect(content).toContain("resolveGetTimUseCase");
    expect(content).toContain("resolveUpdateTimUseCase");
    expect(content).toContain("resolveDeleteTimUseCase");
    expect(content).not.toContain("new PrismaTimRepository");
  });
});
