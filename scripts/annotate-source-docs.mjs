#!/usr/bin/env node
/**
 * Menambahkan header dokumentasi modul ke file src/ yang belum punya blok /** di awal.
 * Jalankan: node scripts/annotate-source-docs.mjs [--dry-run]
 */

import fs from "fs";
import path from "path";

const DRY_RUN = process.argv.includes("--dry-run");
const SRC = path.join(process.cwd(), "src");

const SKIP_DIRS = new Set(["generated-client", "node_modules"]);

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name) || [...SKIP_DIRS].some((s) => full.includes(s))) continue;
      walk(full, acc);
    } else if (/\.(ts|tsx)$/.test(ent.name) && !ent.name.endsWith(".d.ts")) {
      acc.push(full);
    }
  }
  return acc;
}

function hasFileHeader(content) {
  const trimmed = content.replace(/^\uFEFF/, "");
  const m = trimmed.match(/^(['"]use (client|server)['"];?\s*\n)?/);
  const rest = m ? trimmed.slice(m[0].length) : trimmed;
  return /^\s*\/\*\*/.test(rest);
}

function humanize(name) {
  return name
    .replace(/\.tsx?$/, "")
    .replace(/^(I|Prisma|use)/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/-/g, " ")
    .replace(/\.validation$/, " (validasi)")
    .replace(/\.constants$/, " (konstanta)")
    .trim();
}

function describe(rel) {
  const p = rel.replace(/\\/g, "/");
  const base = path.basename(p);
  const name = humanize(base);

  if (p.includes("/core/entities/")) {
    return { modul: `Entity: ${path.basename(p, path.extname(p))}`, tanggung: `Model domain ${name} — logika bisnis dan invariant.` };
  }
  if (p.includes("/core/repositories/")) {
    const isIface = base.startsWith("I") && base[1] === base[1]?.toUpperCase();
    return {
      modul: isIface ? `Repository: ${base}` : `Repository: ${base}`,
      tanggung: isIface
        ? `Kontrak akses data ${name} (implementasi di infrastructure).`
        : `Kontrak akses data ${name}.`,
    };
  }
  if (p.includes("/core/use-cases/")) {
    const parts = p.split("/");
    const domain = parts[parts.indexOf("use-cases") + 1] ?? "domain";
    const op = path.basename(p, ".ts");
    return { modul: `Use case: ${op}`, tanggung: `Operasi bisnis ${humanize(op)} pada domain ${domain}.` };
  }
  if (p.includes("/infrastructure/database/repositories/")) {
    return {
      modul: `Repository: ${path.basename(p, ".ts")}`,
      tanggung: `Implementasi Prisma untuk ${humanize(base.replace("Prisma", ""))}; filter soft delete.`,
    };
  }
  if (p.includes("/infrastructure/database/prisma/")) {
    return { modul: "Prisma client", tanggung: "Singleton koneksi database; jangan instantiate PrismaClient di luar file ini." };
  }
  if (p.includes("/infrastructure/auth/")) {
    return { modul: `Auth: ${base}`, tanggung: "Autentikasi NextAuth v5 / session / middleware." };
  }
  if (p.includes("/infrastructure/cache/")) {
    return { modul: `Cache: ${base}`, tanggung: "Redis / cache-aside untuk performa API." };
  }
  if (p.includes("/application/composition/")) {
    return { modul: `Composition: ${base}`, tanggung: "Wiring dependency use case + repository (composition root)." };
  }
  if (p.includes("/application/policies/")) {
    return { modul: `Policy: ${base}`, tanggung: "Kebijakan otorisasi lintas hierarki resource." };
  }
  if (p.includes("/application/errors/")) {
    return { modul: `Error: ${base}`, tanggung: "Error terketik application layer." };
  }
  if (p.includes("/interface-adapters/")) {
    return { modul: `HTTP adapter: ${base}`, tanggung: "Mapping error/response HTTP untuk route API." };
  }
  if (p.match(/\/app\/api\/v1\/.+\/route\.ts$/)) {
    const route = p.replace(/^src\/app\/api\/v1\//, "").replace(/\/route\.ts$/, "");
    return { modul: `API: /api/v1/${route}`, tanggung: "Route handler REST; auth + validasi Zod + use case." };
  }
  if (p.includes("/app/api/auth/")) {
    return { modul: "API: NextAuth", tanggung: "Handler Auth.js (sign-in, session, CSRF)." };
  }
  if (p.includes("/app/(dashboard)/") && base === "page.tsx") {
    const page = p.replace("src/app/(dashboard)/", "").replace("/page.tsx", "");
    return { modul: `Halaman: /${page}`, tanggung: "UI dashboard — data fetching via hooks React Query." };
  }
  if (p.includes("/app/(auth)/")) {
    return { modul: `Halaman auth: ${p.split("/").slice(-2, -1)[0]}`, tanggung: "Halaman publik (login)." };
  }
  if (p.includes("/app/layout") || base === "layout.tsx") {
    return { modul: "Layout aplikasi", tanggung: "Root layout Next.js — provider session & query." };
  }
  if (p.includes("/shared/validations/")) {
    return { modul: `Validasi: ${base}`, tanggung: `Schema Zod input API untuk ${humanize(base)}.` };
  }
  if (p.includes("/shared/utils/")) {
    return { modul: `Util: ${base}`, tanggung: "Helper bersama lintas layer." };
  }
  if (p.includes("/shared/lib/")) {
    return { modul: `Library: ${base}`, tanggung: "Wrapper/klien shared (mis. API client)." };
  }
  if (p.includes("/shared/constants/")) {
    return { modul: `Konstanta: ${base}`, tanggung: "Nilai tetap domain atau teknis." };
  }
  if (p.includes("/presentation/hooks/")) {
    return { modul: `Hook: ${base}`, tanggung: `Data fetching/mutasi TanStack Query untuk ${humanize(base.replace("use-", ""))}.` };
  }
  if (p.includes("/presentation/providers/")) {
    return { modul: `Provider: ${base}`, tanggung: "React context provider aplikasi." };
  }
  if (p.includes("/presentation/components/ui/")) {
    return { modul: `UI primitif: ${base}`, tanggung: "Komponen dasar shadcn/ui (Radix + Tailwind)." };
  }
  if (p.includes("/presentation/components/")) {
    return { modul: `Komponen: ${base}`, tanggung: "Komponen UI reusable presentasi." };
  }
  if (p.includes("/shared-kernel/")) {
    return { modul: `Shared kernel: ${base}`, tanggung: "Primitive lintas domain." };
  }
  return { modul: path.basename(p), tanggung: `Modul sumber ${p.replace(/^src\//, "")}.` };
}

function buildHeader(meta) {
  return `/**
 * Modul: ${meta.modul}
 * Tanggung jawab: ${meta.tanggung}
 */

`;
}

function prependHeader(filePath, header) {
  let content = fs.readFileSync(filePath, "utf8");
  if (hasFileHeader(content)) return false;

  const useDirective = content.match(/^(['"]use (client|server)['"];?\s*\n)/);
  if (useDirective) {
    content = useDirective[0] + "\n" + header + content.slice(useDirective[0].length);
  } else {
    content = header + content;
  }

  if (!DRY_RUN) fs.writeFileSync(filePath, content, "utf8");
  return true;
}

const files = walk(SRC);
let updated = 0;
let skipped = 0;

for (const file of files) {
  const rel = path.relative(process.cwd(), file);
  const content = fs.readFileSync(file, "utf8");
  if (hasFileHeader(content)) {
    skipped++;
    continue;
  }
  const meta = describe(rel);
  const header = buildHeader(meta);
  if (prependHeader(file, header)) {
    updated++;
    if (DRY_RUN) console.log("[dry-run]", rel);
  }
}

console.log(
  DRY_RUN
    ? `Dry-run: ${updated} file akan ditambah header (${skipped} sudah punya).`
    : `Selesai: ${updated} file ditambah header, ${skipped} dilewati.`,
);
