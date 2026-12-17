import { describe, expect, it } from 'bun:test';
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const routes = [
  "src/app/api/v1/tim/route.ts",
  "src/app/api/v1/iku/route.ts",
  "src/app/api/v1/bahan/route.ts",
  "src/app/api/v1/periode/route.ts",
  "src/app/api/v1/unit-kerja/route.ts",
];

describe("list pagination contract", () => {
  it.each(routes)("returns total and pagination metadata from %s", (routePath) => {
    const content = readFileSync(resolve(process.cwd(), routePath), "utf-8");

    expect(content).toContain("buildPaginationMeta");
    expect(content).toContain("total");
    expect(content).toContain("pagination");
  });
});
