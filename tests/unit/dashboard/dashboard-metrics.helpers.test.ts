import { describe, expect, it } from "bun:test";
import {
  summarizeActivityStatusCounts,
  summarizeActivityStatusCountsByRkAnggota,
  sumActivitySummaries,
} from "@/app/api/v1/dashboard/metrics/dashboard-metrics.helpers";

describe("dashboard metrics helpers", () => {
  it("summarizes flat activity status counts", () => {
    expect(
      summarizeActivityStatusCounts([
        { status: "TODO", _count: { _all: 2 } },
        { status: "DONE", _count: { _all: 3 } },
        { status: "REVIEW", _count: { _all: 1 } },
      ]),
    ).toEqual({ total: 6, done: 3 });
  });

  it("summarizes activity counts per RK anggota", () => {
    const summaryByRk = summarizeActivityStatusCountsByRkAnggota([
      { rkAnggotaId: "rk-1", status: "TODO", _count: { _all: 2 } },
      { rkAnggotaId: "rk-1", status: "DONE", _count: { _all: 4 } },
      { rkAnggotaId: "rk-2", status: "DONE", _count: { _all: 1 } },
    ]);

    expect(summaryByRk.get("rk-1")).toEqual({ total: 6, done: 4 });
    expect(summaryByRk.get("rk-2")).toEqual({ total: 1, done: 1 });
  });

  it("sums multiple RK summaries and treats missing RK as zero", () => {
    const summaryByRk = new Map([
      ["rk-1", { total: 6, done: 4 }],
      ["rk-2", { total: 1, done: 1 }],
    ]);

    expect(sumActivitySummaries(["rk-1", "missing", "rk-2"], summaryByRk)).toEqual({
      total: 7,
      done: 5,
    });
  });
});
