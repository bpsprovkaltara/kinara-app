import { describe, expect, it } from 'bun:test';
import { buildPaginationMeta, normalizePagination } from "@/shared/utils/pagination";

describe("normalizePagination", () => {
  it("uses defaults for missing values", () => {
    expect(normalizePagination(new URLSearchParams())).toEqual({
      page: 1,
      limit: 20,
    });
  });

  it("clamps invalid and oversized values", () => {
    expect(
      normalizePagination(
        new URLSearchParams({ page: "-4", limit: "1000" }),
      ),
    ).toEqual({ page: 1, limit: 100 });
  });

  it("allows custom defaults and max limit", () => {
    expect(
      normalizePagination(new URLSearchParams({ page: "2" }), {
        defaultLimit: 5,
        maxLimit: 10,
      }),
    ).toEqual({ page: 2, limit: 5 });
  });

  it("builds pagination metadata", () => {
    expect(buildPaginationMeta({ page: 2, limit: 10, total: 25 })).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });
});
