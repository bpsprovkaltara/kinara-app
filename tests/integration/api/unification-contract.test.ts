import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "bun:test";

import { ValidationError } from "@/application/errors/ValidationError";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { err, isErr, isOk, ok } from "@/shared-kernel/result";

function listTypeScriptFiles(root: string): string[] {
  return readdirSync(root).flatMap((entry) => {
    const path = resolve(root, entry);
    const stats = statSync(path);

    if (stats.isDirectory()) return listTypeScriptFiles(path);
    if (path.endsWith(".ts") || path.endsWith(".tsx")) return [path];

    return [];
  });
}

function toRelative(paths: string[]): string[] {
  return paths.map((path) => relative(process.cwd(), path)).sort();
}

describe("Unification architecture contract", () => {
  it("exposes shared Result guards and unwraps HTTP boundary errors", () => {
    const success = ok("value");
    const failure = err(new ValidationError("Input tidak valid"));

    expect(isOk(success)).toBe(true);
    expect(isErr(success)).toBe(false);
    expect(unwrap(success)).toBe("value");

    expect(isErr(failure)).toBe(true);
    expect(isOk(failure)).toBe(false);
    expect(() => unwrap(failure)).toThrow(ValidationError);
  });

  it("keeps core use cases on pure Result instead of legacy success shape", () => {
    const offenders = listTypeScriptFiles(resolve(process.cwd(), "src/core/use-cases"))
      .filter((path) => /\bsuccess\s*:/.test(readFileSync(path, "utf-8")));

    expect(toRelative(offenders)).toEqual([]);
  });

  it("keeps API routes using unwrap instead of branching on Result internals", () => {
    const offenders = listTypeScriptFiles(resolve(process.cwd(), "src/app/api"))
      .filter((path) => /result\.success|!\s*result\.ok/.test(readFileSync(path, "utf-8")));

    expect(toRelative(offenders)).toEqual([]);
  });

  it("removes the deprecated check-authorization module from source imports", () => {
    const legacyPath = resolve(process.cwd(), "src/shared/utils/check-authorization.ts");
    const importOffenders = listTypeScriptFiles(resolve(process.cwd(), "src"))
      .filter((path) => readFileSync(path, "utf-8").includes("shared/utils/check-authorization"));

    expect(existsSync(legacyPath)).toBe(false);
    expect(toRelative(importOffenders)).toEqual([]);
  });
});
