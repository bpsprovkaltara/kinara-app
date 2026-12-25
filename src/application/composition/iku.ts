/**
 * Modul: Composition: iku.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 *
 * Versi V2: tambah resolver untuk use case cascade IKU lintas satker.
 */

import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaIKURepository } from "@/infrastructure/database/repositories/PrismaIKURepository";
import { PrismaUnitKerjaRepository } from "@/infrastructure/database/repositories/PrismaUnitKerjaRepository";
import { CreateIKUUseCase } from "@/core/use-cases/iku/CreateIKU";
import { ListIKUUseCase } from "@/core/use-cases/iku/ListIKU";
import { GetIKUUseCase } from "@/core/use-cases/iku/GetIKU";
import { UpdateIKUUseCase } from "@/core/use-cases/iku/UpdateIKU";
import { DeleteIKUUseCase } from "@/core/use-cases/iku/DeleteIKU";
import { TurunkanIKUUseCase } from "@/core/use-cases/iku/TurunkanIKU";
import { TerimaIKUTurunanUseCase } from "@/core/use-cases/iku/TerimaIKUTurunan";
import { AjukanRevisiTargetIKUUseCase } from "@/core/use-cases/iku/AjukanRevisiTargetIKU";
import { ApproveRevisiTargetIKUUseCase } from "@/core/use-cases/iku/ApproveRevisiTargetIKU";
import { RejectRevisiTargetIKUUseCase } from "@/core/use-cases/iku/RejectRevisiTargetIKU";

function buildRepository() {
  return new PrismaIKURepository(prisma);
}

function buildUnitKerjaRepository() {
  return new PrismaUnitKerjaRepository(prisma);
}

export function resolveCreateIKUUseCase() {
  return new CreateIKUUseCase(buildRepository());
}

export function resolveListIKUUseCase() {
  return new ListIKUUseCase(buildRepository());
}

export function resolveGetIKUUseCase() {
  return new GetIKUUseCase(buildRepository());
}

export function resolveUpdateIKUUseCase() {
  return new UpdateIKUUseCase(buildRepository());
}

export function resolveDeleteIKUUseCase() {
  return new DeleteIKUUseCase(buildRepository());
}

/** Resolver use case penurunan IKU Provinsi → Kab/Kota */
export function resolveTurunkanIKUUseCase() {
  return new TurunkanIKUUseCase(buildRepository(), buildUnitKerjaRepository());
}

/** Resolver use case penerimaan IKU anak oleh Kab/Kota */
export function resolveTerimaIKUTurunanUseCase() {
  return new TerimaIKUTurunanUseCase(buildRepository());
}

/** Resolver use case pengajuan revisi target IKU oleh Kab/Kota */
export function resolveAjukanRevisiTargetIKUUseCase() {
  return new AjukanRevisiTargetIKUUseCase(buildRepository());
}

/** Resolver use case persetujuan revisi target IKU oleh KEPALA Prov */
export function resolveApproveRevisiTargetIKUUseCase() {
  return new ApproveRevisiTargetIKUUseCase(buildRepository(), buildUnitKerjaRepository());
}

/** Resolver use case penolakan revisi target IKU oleh KEPALA Prov */
export function resolveRejectRevisiTargetIKUUseCase() {
  return new RejectRevisiTargetIKUUseCase(buildRepository(), buildUnitKerjaRepository());
}
