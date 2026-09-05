import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import {
  LAYER_ALLOWLIST,
  LAYER_MAX,
  SIZE_ALLOWLIST,
  SIZE_MAX,
  CLIENT_FETCH_ALLOWLIST,
  CLIENT_FETCH_MAX,
} from "../../eslint.legacy-allowlist.mjs";

/**
 * Penjaga pagar arsitektur: daftar pengecualian hanya boleh menyusut dan
 * tidak boleh berisi path basi. eslint.config.mjs memuat asersi MAX yang
 * sama saat startup; test ini membuat pelanggaran terlihat di `pnpm test`.
 */

describe("eslint.legacy-allowlist", () => {
  const tables: Array<[string, string[], number]> = [
    ["LAYER_ALLOWLIST", LAYER_ALLOWLIST, LAYER_MAX],
    ["SIZE_ALLOWLIST", SIZE_ALLOWLIST, SIZE_MAX],
    ["CLIENT_FETCH_ALLOWLIST", CLIENT_FETCH_ALLOWLIST, CLIENT_FETCH_MAX],
  ];

  it.each(tables)("%s tidak melebihi MAX-nya", (_name, list, max) => {
    expect(list.length).toBeLessThanOrEqual(max);
  });

  it.each(tables)("%s tidak berisi path basi", (_name, list) => {
    const stale = list.filter((p) => !existsSync(p));
    expect(stale).toEqual([]);
  });

  it("tidak ada entri duplikat", () => {
    for (const [, list] of tables) {
      expect(new Set(list).size).toBe(list.length);
    }
  });
});
