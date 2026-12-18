import { beforeEach, describe, expect, it, vi } from "bun:test";

const queryRaw = vi.fn();

vi.mock("@/infrastructure/database/prisma/client", () => ({
  prisma: { $queryRaw: queryRaw },
}));

describe("GET /api/health", () => {
  beforeEach(() => queryRaw.mockReset());

  it("mengembalikan ready ketika PostgreSQL dapat dijangkau", async () => {
    queryRaw.mockResolvedValue([{ result: 1 }]);
    const { GET } = await import("@/app/api/health/route");

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ready" });
  });

  it("mengembalikan 503 tanpa membocorkan detail error", async () => {
    queryRaw.mockImplementationOnce(() => {
      throw new Error("database unavailable");
    });
    const { GET } = await import("@/app/api/health/route");

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "unavailable" });
  });
});
