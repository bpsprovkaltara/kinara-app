import { describe, expect, it } from "bun:test";

import {
  DEMO_ACCOUNTS,
  getDemoSeedSummary,
  validateDemoSeedFixture,
} from "../../../prisma/seeds/demo-fixtures";

describe("demo seed fixture", () => {
  it("defines the planned medium-size dataset", () => {
    expect(getDemoSeedSummary()).toEqual({
      admin: 1,
      ketua: 4,
      anggota: 12,
      teams: 4,
      projects: 8,
      rkAnggota: 16,
      kegiatan: 24,
      aktivitas: 48,
    });
  });

  it("keeps demo credentials memorable and unique", () => {
    expect(() => validateDemoSeedFixture()).not.toThrow();
    expect(DEMO_ACCOUNTS.find((account) => account.email === "ketua1@kinara.dev")).toMatchObject({
      password: "ketua1",
      kind: "ketua",
    });
    expect(DEMO_ACCOUNTS.find((account) => account.email === "anggota12@kinara.dev")).toMatchObject({
      password: "anggota12",
      kind: "anggota",
    });
  });
});
