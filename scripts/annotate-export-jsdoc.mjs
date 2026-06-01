#!/usr/bin/env node
/**
 * Menambahkan JSDoc satu baris pada export publik utama yang belum terdokumentasi.
 * Jalankan: node scripts/annotate-export-jsdoc.mjs [--dry-run]
 */

import fs from "fs";
import path from "path";

const DRY_RUN = process.argv.includes("--dry-run");
const SRC = path.join(process.cwd(), "src");

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === "generated-client" || full.includes("generated-client")) continue;
      walk(full, acc);
    } else if (/\.(ts|tsx)$/.test(ent.name) && !ent.name.endsWith(".d.ts")) {
      acc.push(full);
    }
  }
  return acc;
}

function hasJSDocAbove(lines, index) {
  for (let i = index - 1; i >= Math.max(0, index - 4); i--) {
    const line = lines[i].trim();
    if (line === "") continue;
    if (line.endsWith("*/")) return true;
    if (line.startsWith("//") || line.startsWith("*")) continue;
    return false;
  }
  return false;
}

function jsdocForExport(line, filePath) {
  const p = filePath.replace(/\\/g, "/");

  const routeMatch = line.match(/^export\s+async\s+function\s+(GET|POST|PATCH|PUT|DELETE)\b/);
  if (routeMatch && p.includes("/app/api/")) {
    const method = routeMatch[1];
    const isDetail = /\/\[[^\]]+\]\/route\.ts$/.test(p);
    const verbs = {
      GET: isDetail ? "Detail satu resource" : "Daftar/filter resource",
      POST: "Membuat resource baru",
      PATCH: "Memperbarui resource",
      PUT: "Mengganti resource",
      DELETE: "Menghapus resource (soft delete bila berlaku)",
    };
    return `/** ${method} — ${verbs[method] ?? method}. */`;
  }

  const hookMatch = line.match(/^export\s+function\s+(use[A-Z]\w*)/);
  if (hookMatch) {
    return `/** Hook React Query: ${hookMatch[1]}. */`;
  }

  const classMatch = line.match(/^export\s+class\s+(\w+)/);
  if (classMatch && p.includes("/use-cases/")) {
    return `/** Use case: ${classMatch[1]}. */`;
  }

  const fnMatch = line.match(/^export\s+(?:async\s+)?function\s+(\w+)/);
  if (fnMatch) {
    const name = fnMatch[1];
    if (p.includes("/shared/utils/")) {
      return `/** Util: ${name}. */`;
    }
    if (p.includes("/interface-adapters/")) {
      return `/** Adapter HTTP: ${name}. */`;
    }
    if (p.includes("/presentation/components/")) {
      return `/** Komponen: ${name}. */`;
    }
  }

  return null;
}

function processFile(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split("\n");
  let changed = false;
  const insertions = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!/^export\s/.test(line.trim())) continue;
    if (/^export\s+(type|interface|enum)\s/.test(line)) continue;
    if (/^export\s*\{/.test(line)) continue;
    if (/^export\s+default\s+(type|interface)/.test(line)) continue;
    if (hasJSDocAbove(lines, i)) continue;

    const doc = jsdocForExport(line, filePath);
    if (!doc) continue;

    const indent = line.match(/^(\s*)/)?.[1] ?? "";
    insertions.push({ index: i, lines: [indent + doc] });
    changed = true;
  }

  // execute method in use cases
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*async\s+execute\s*\(/.test(lines[i])) continue;
    if (!filePath.includes(`${path.sep}use-cases${path.sep}`)) continue;
    if (hasJSDocAbove(lines, i)) continue;
    const indent = lines[i].match(/^(\s*)/)?.[1] ?? "  ";
    insertions.push({ index: i, lines: [`${indent}/** Menjalankan logika use case. */`] });
    changed = true;
  }

  if (!changed) return false;

  insertions.sort((a, b) => b.index - a.index);
  for (const { index, lines: ins } of insertions) {
    lines.splice(index, 0, ...ins);
  }

  const next = lines.join("\n");
  if (!DRY_RUN) fs.writeFileSync(filePath, next, "utf8");
  return true;
}

const files = walk(SRC);
let updated = 0;
for (const f of files) {
  if (processFile(f)) {
    updated++;
    if (DRY_RUN) console.log("[dry-run]", path.relative(process.cwd(), f));
  }
}

console.log(
  DRY_RUN
    ? `Dry-run: JSDoc ditambahkan di ${updated} file.`
    : `Selesai: JSDoc export ditambahkan di ${updated} file.`,
);
