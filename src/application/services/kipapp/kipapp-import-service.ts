/**
 * Modul: kipapp-import-service.ts
 * Tanggung jawab: Modul sumber application/services/kipapp/kipapp-import-service.ts.
 */

import bcrypt from 'bcryptjs';
import {
  JenisJabatan,
  JenisSatker,
  JenisWilayah,
  PrismaClient,
  StatusPegawai,
} from '@/infrastructure/database/prisma/generated-client';
import { hashKipappPayload } from '@/application/services/kipapp/kipapp-hash';
import {
  proyekPayloadSchema,
  timMatriksPayloadSchema,
} from '@/shared/validations/kipapp.validation';

export type ImportCounters = {
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
};

export type ImportResult = {
  batchId: string;
  rawPayloadId: string;
  status: 'OK' | 'PARTIAL' | 'ERROR';
  counters: ImportCounters;
  errorMessage?: string;
};

function bump(c: ImportCounters, kind: 'inserted' | 'updated' | 'skipped') {
  c[kind] += 1;
}

function parsePeriodeId(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined;
  const n = typeof value === 'number' ? value : parseInt(String(value), 10);
  return Number.isFinite(n) ? n : undefined;
}

async function ensurePeriode(
  prisma: PrismaClient,
  entry: { periodeid?: unknown; tahun?: unknown },
  counters: ImportCounters,
) {
  const kipappPeriodeId = parsePeriodeId(entry.periodeid) ?? 8;
  const year = parsePeriodeId(entry.tahun) ?? new Date().getFullYear();

  const byKipapp = await prisma.periodeKinerja.findFirst({
    where: { kipappPeriodeId, deletedAt: null },
  });
  if (byKipapp) {
    bump(counters, 'skipped');
    return byKipapp;
  }

  const byYear = await prisma.periodeKinerja.findFirst({
    where: { year, deletedAt: null },
  });
  if (byYear) {
    const updated = await prisma.periodeKinerja.update({
      where: { id: byYear.id },
      data: { kipappPeriodeId, isActive: true, status: 'AKTIF' },
    });
    bump(counters, 'updated');
    return updated;
  }

  const created = await prisma.periodeKinerja.create({
    data: {
      name: `Tahun ${year}`,
      year,
      startDate: new Date(`${year}-01-01`),
      endDate: new Date(`${year}-12-31`),
      status: 'AKTIF',
      isActive: true,
      kipappPeriodeId,
    },
  });
  bump(counters, 'inserted');
  return created;
}

async function ensureWilayahAndUnitKerja(
  prisma: PrismaClient,
  entry: {
    kodewilayah?: string;
    unitkerjaid?: string;
    kodeunitkerja?: string;
    namaunitkerja?: string;
  },
  counters: ImportCounters,
) {
  const kodeBps = entry.kodewilayah ?? '6500';
  let wilayah = await prisma.wilayah.findFirst({ where: { kodeBps, deletedAt: null } });
  if (!wilayah) {
    wilayah = await prisma.wilayah.create({
      data: {
        kodeBps,
        nama: 'Kalimantan Utara',
        jenis: JenisWilayah.PROVINSI,
        kipappWilayahId: `${kodeBps}_11`,
      },
    });
    bump(counters, 'inserted');
  } else {
    bump(counters, 'skipped');
  }

  const kipappUnitKerjaId = entry.unitkerjaid ?? '100';
  const code = entry.kodeunitkerja ?? 'BPS-KALTARA';
  let unitKerja = await prisma.unitKerja.findFirst({
    where: { kipappUnitKerjaId, deletedAt: null },
  });
  if (!unitKerja) {
    unitKerja = await prisma.unitKerja.create({
      data: {
        name: entry.namaunitkerja ?? 'BPS Provinsi Kalimantan Utara',
        code,
        slug: `kipapp-${code.toLowerCase()}`,
        kipappUnitKerjaId,
        kodeBps: code,
        jenisSatker: JenisSatker.PROVINSI,
        wilayahId: wilayah.id,
      },
    });
    bump(counters, 'inserted');
  } else {
    bump(counters, 'updated');
    unitKerja = await prisma.unitKerja.update({
      where: { id: unitKerja.id },
      data: { wilayahId: wilayah.id, name: entry.namaunitkerja ?? unitKerja.name },
    });
  }

  return { wilayah, unitKerja };
}

async function ensureKipappUser(
  prisma: PrismaClient,
  kipappPegawaiId: string,
  nama: string,
) {
  const email = `kipapp-${kipappPegawaiId}@import.kinara.local`;
  const password = await bcrypt.hash(`kipapp-${kipappPegawaiId}`, 10);
  return prisma.user.upsert({
    where: { email },
    update: { name: nama },
    create: {
      email,
      password,
      name: nama,
      isActive: false,
    },
  });
}

async function ensurePegawai(
  prisma: PrismaClient,
  data: {
    kipappPegawaiId: string;
    nip: string;
    nama: string;
    unitKerjaId: string;
    jabatanId?: string | null;
    jabatanLabel: string;
    gelarDepan?: string | null;
    gelarBelakang?: string | null;
  },
  counters: ImportCounters,
) {
  const existingByKipapp = await prisma.pegawai.findFirst({
    where: { kipappPegawaiId: data.kipappPegawaiId, deletedAt: null },
  });
  if (existingByKipapp) {
    await prisma.pegawai.update({
      where: { id: existingByKipapp.id },
      data: {
        namaLengkap: data.nama,
        nip: data.nip,
        jabatanId: data.jabatanId ?? undefined,
        jabatan: data.jabatanLabel,
        gelarDepan: data.gelarDepan ?? undefined,
        gelarBelakang: data.gelarBelakang ?? undefined,
      },
    });
    bump(counters, 'updated');
    return existingByKipapp;
  }

  const existingByNip = await prisma.pegawai.findFirst({
    where: { nip: data.nip, deletedAt: null },
  });
  if (existingByNip) {
    await prisma.pegawai.update({
      where: { id: existingByNip.id },
      data: {
        kipappPegawaiId: data.kipappPegawaiId,
        namaLengkap: data.nama,
        jabatanId: data.jabatanId ?? undefined,
        jabatan: data.jabatanLabel,
        gelarDepan: data.gelarDepan ?? undefined,
        gelarBelakang: data.gelarBelakang ?? undefined,
      },
    });
    bump(counters, 'updated');
    return existingByNip;
  }

  const user = await ensureKipappUser(prisma, data.kipappPegawaiId, data.nama);
  const created = await prisma.pegawai.create({
    data: {
      userId: user.id,
      unitKerjaId: data.unitKerjaId,
      kipappPegawaiId: data.kipappPegawaiId,
      nip: data.nip,
      nipBps: data.nip.slice(0, 9),
      namaLengkap: data.nama,
      email: user.email!,
      jabatan: data.jabatanLabel,
      jenisJabatan: JenisJabatan.FUNGSIONAL,
      golongan: '-',
      tanggalMasuk: new Date(),
      status: StatusPegawai.AKTIF,
      jabatanId: data.jabatanId ?? undefined,
      gelarDepan: data.gelarDepan ?? undefined,
      gelarBelakang: data.gelarBelakang ?? undefined,
    },
  });
  bump(counters, 'inserted');
  return created;
}

export async function transformTimMatriks(
  prisma: PrismaClient,
  payload: unknown,
  counters: ImportCounters,
) {
  const entries = timMatriksPayloadSchema.parse(payload);
  const first = entries[0];
  const periode = await ensurePeriode(prisma, first, counters);
  const { unitKerja } = await ensureWilayahAndUnitKerja(prisma, first, counters);

  const rkKetuaByKipapp = new Map<string, string>();

  for (const entry of entries) {
    let tim = await prisma.tim.findFirst({
      where: { kipappTimId: entry.timkerjaid, deletedAt: null },
    });
    if (!tim) {
      tim = await prisma.tim.create({
        data: {
          name: entry.namatim,
          kipappTimId: entry.timkerjaid,
          kipappLevel: entry.leveltim ? Number(entry.leveltim) : undefined,
          unitKerjaId: unitKerja.id,
          periodeId: periode.id,
          isActive: true,
        },
      });
      bump(counters, 'inserted');
    } else {
      tim = await prisma.tim.update({
        where: { id: tim.id },
        data: { name: entry.namatim, unitKerjaId: unitKerja.id, periodeId: periode.id },
      });
      bump(counters, 'updated');
    }

    for (const anggota of entry.anggota) {
      const jabatan = anggota.jabatanid
        ? await prisma.jabatan.findFirst({ where: { kipappJabatanId: anggota.jabatanid } })
        : null;
      const nip = anggota.nipbaru || anggota.niplama || `KIPAPP-${anggota.pegawaiid}`;
      const pegawai = await ensurePegawai(
        prisma,
        {
          kipappPegawaiId: anggota.pegawaiid,
          nip,
          nama: anggota.nama,
          unitKerjaId: unitKerja.id,
          jabatanId: jabatan?.id,
          jabatanLabel: anggota.jabatan ?? jabatan?.nama ?? 'Pelaksana',
        },
        counters,
      );

      const isKetua = anggota.isketua === 1 || anggota.isketua === true;
      const existingMember = await prisma.anggotaTim.findFirst({
        where: { timId: tim.id, pegawaiId: pegawai.id, deletedAt: null },
      });
      if (!existingMember) {
        await prisma.anggotaTim.create({
          data: { timId: tim.id, pegawaiId: pegawai.id, isKetua },
        });
        bump(counters, 'inserted');
      } else if (existingMember.isKetua !== isKetua) {
        await prisma.anggotaTim.update({
          where: { id: existingMember.id },
          data: { isKetua },
        });
        bump(counters, 'updated');
      } else {
        bump(counters, 'skipped');
      }

      for (const rk of anggota.rencanakinerja ?? []) {
        if (rkKetuaByKipapp.has(rk.rkketuaid)) continue;

        let iku = await prisma.iKU.findFirst({
          where: { kipappRkKetuaId: rk.rkketuaid, deletedAt: null },
        });
        if (!iku) {
          const code = `IKU-KIPAPP-${rk.rkketuaid}`;
          iku = await prisma.iKU.create({
            data: {
              periodeId: periode.id,
              timId: tim.id,
              unitKerjaId: unitKerja.id,
              code,
              name: rk.rencanakinerja.slice(0, 500),
              target: 100,
              kipappRkKetuaId: rk.rkketuaid,
            },
          });
          bump(counters, 'inserted');
        } else {
          bump(counters, 'skipped');
        }

        let rkKetua = await prisma.rKKetua.findFirst({
          where: { kipappRkKetuaId: rk.rkketuaid, deletedAt: null },
        });
        if (!rkKetua) {
          rkKetua = await prisma.rKKetua.create({
            data: {
              ikuId: iku.id,
              timId: tim.id,
              code: `RKK-${rk.rkketuaid}`,
              name: rk.rencanakinerja.slice(0, 500),
              kipappRkKetuaId: rk.rkketuaid,
            },
          });
          bump(counters, 'inserted');
        } else {
          bump(counters, 'skipped');
        }
        rkKetuaByKipapp.set(rk.rkketuaid, rkKetua.id);
      }
    }
  }

  return { periodeId: periode.id, unitKerjaId: unitKerja.id, rkKetuaByKipapp };
}


async function ensureTimFromProyekEntry(
  prisma: PrismaClient,
  entry: {
    timkerjaid?: string;
    namatim?: string;
    periodeid?: unknown;
    tahun?: unknown;
    kodewilayah?: string;
    unitkerjaid?: string;
    kodeunitkerja?: string;
    namaunitkerja?: string;
  },
  periodeId: string,
  unitKerjaId: string,
  counters: ImportCounters,
) {
  if (!entry.timkerjaid) return null;
  let tim = await prisma.tim.findFirst({
    where: { kipappTimId: entry.timkerjaid, deletedAt: null },
  });
  if (!tim) {
    tim = await prisma.tim.create({
      data: {
        name: entry.namatim ?? `Tim ${entry.timkerjaid}`,
        kipappTimId: entry.timkerjaid,
        unitKerjaId,
        periodeId,
        isActive: true,
      },
    });
    bump(counters, 'inserted');
  } else {
    bump(counters, 'skipped');
  }
  return tim;
}

async function ensureRkKetuaForProyekEntry(
  prisma: PrismaClient,
  entry: {
    rkketuaid: string;
    rencanakinerjaketua?: string;
    namatim?: string;
  },
  timId: string,
  periodeId: string,
  unitKerjaId: string,
  counters: ImportCounters,
) {
  let rkKetua = await prisma.rKKetua.findFirst({
    where: { kipappRkKetuaId: entry.rkketuaid, deletedAt: null },
  });
  if (rkKetua) {
    bump(counters, 'skipped');
    return rkKetua;
  }

  const rkName = (entry.rencanakinerjaketua ?? entry.namatim ?? `RK ${entry.rkketuaid}`).slice(0, 500);
  let iku = await prisma.iKU.findFirst({
    where: { kipappRkKetuaId: entry.rkketuaid, deletedAt: null },
  });
  if (!iku) {
    iku = await prisma.iKU.create({
      data: {
        periodeId,
        timId,
        unitKerjaId,
        code: `IKU-KIPAPP-${entry.rkketuaid}`,
        name: rkName,
        target: 100,
        kipappRkKetuaId: entry.rkketuaid,
      },
    });
    bump(counters, 'inserted');
  }

  rkKetua = await prisma.rKKetua.create({
    data: {
      ikuId: iku.id,
      timId,
      code: `RKK-${entry.rkketuaid}`,
      name: rkName,
      kipappRkKetuaId: entry.rkketuaid,
    },
  });
  bump(counters, 'inserted');
  return rkKetua;
}


export async function transformProyek(
  prisma: PrismaClient,
  payload: unknown,
  counters: ImportCounters,
  context?: { rkKetuaByKipapp?: Map<string, string> },
) {
  const entries = proyekPayloadSchema.parse(payload);
  const first = entries[0];
  const periode = await ensurePeriode(prisma, first, counters);
  const { unitKerja } = await ensureWilayahAndUnitKerja(prisma, first, counters);

  for (const entry of entries) {
    const tim = await ensureTimFromProyekEntry(
      prisma,
      entry,
      periode.id,
      unitKerja.id,
      counters,
    );
    if (!tim) {
      counters.failed += 1;
      continue;
    }

    const rkKetua = await ensureRkKetuaForProyekEntry(
      prisma,
      entry,
      tim.id,
      periode.id,
      unitKerja.id,
      counters,
    );

    let proyek = await prisma.proyek.findFirst({
      where: { kipappProyekId: entry.proyekid, deletedAt: null },
    });
    if (!proyek) {
      const code = `PRY-KIPAPP-${entry.proyekid}`;
      proyek = await prisma.proyek.create({
        data: {
          rkKetuaId: rkKetua.id,
          code,
          name: entry.namaproyek.slice(0, 500),
          kipappProyekId: entry.proyekid,
          status: 'BERJALAN',
        },
      });
      bump(counters, 'inserted');
    } else {
      proyek = await prisma.proyek.update({
        where: { id: proyek.id },
        data: { name: entry.namaproyek.slice(0, 500), rkKetuaId: rkKetua.id },
      });
      bump(counters, 'updated');
    }

    for (const anggota of entry.anggota) {
      const nip = anggota.nipbaru || `KIPAPP-${anggota.pegawaiid}`;
      const pegawai = await ensurePegawai(
        prisma,
        {
          kipappPegawaiId: anggota.pegawaiid,
          nip,
          nama: anggota.nama,
          unitKerjaId: unitKerja.id,
          jabatanLabel: anggota.namajabatan ?? 'Anggota Proyek',
        },
        counters,
      );

      const isPrimary = anggota.isadmin === 1 || anggota.isadmin === true;
      await prisma.proyekPIC.upsert({
        where: {
          proyekId_pegawaiId: { proyekId: proyek.id, pegawaiId: pegawai.id },
        },
        create: {
          proyekId: proyek.id,
          pegawaiId: pegawai.id,
          isPrimary,
          peran: isPrimary ? 'PIC' : 'Anggota',
        },
        update: { isPrimary, peran: isPrimary ? 'PIC' : 'Anggota' },
      });
      bump(counters, 'updated');

      if (isPrimary) {
        await prisma.proyekPIC.updateMany({
          where: { proyekId: proyek.id, pegawaiId: { not: pegawai.id } },
          data: { isPrimary: false },
        });
      }

      const rkCode = `RKA-${entry.proyekid}-${anggota.pegawaiid}`;
      let rkAnggota = await prisma.rKAnggota.findFirst({
        where: { proyekId: proyek.id, code: rkCode, deletedAt: null },
      });
      if (!rkAnggota) {
        rkAnggota = await prisma.rKAnggota.create({
          data: {
            proyekId: proyek.id,
            code: rkCode,
            name: `${anggota.nama} — ${entry.namaproyek}`.slice(0, 500),
            status: 'DRAFT',
          },
        });
        bump(counters, 'inserted');
      }

      const ark = await prisma.anggotaRKAnggota.findFirst({
        where: {
          rkAnggotaId: rkAnggota.id,
          pegawaiId: pegawai.id,
          deletedAt: null,
        },
      });
      if (!ark) {
        await prisma.anggotaRKAnggota.create({
          data: {
            rkAnggotaId: rkAnggota.id,
            pegawaiId: pegawai.id,
            kipappAnggotaId: anggota.anggotaid,
          },
        });
        bump(counters, 'inserted');
      } else {
        await prisma.anggotaRKAnggota.update({
          where: { id: ark.id },
          data: { kipappAnggotaId: anggota.anggotaid },
        });
        bump(counters, 'updated');
      }
    }
  }

  return { periodeId: periode.id };
}


export async function reprocessKipappRawPayload(
  prisma: PrismaClient,
  rawPayloadId: string,
  createdById?: string,
): Promise<ImportResult> {
  const raw = await prisma.kipappRawPayload.findUnique({ where: { id: rawPayloadId } });
  if (!raw) {
    return {
      batchId: '',
      rawPayloadId,
      status: 'ERROR',
      counters: { inserted: 0, updated: 0, skipped: 0, failed: 1 },
      errorMessage: 'Raw payload not found',
    };
  }

  await prisma.kipappRawPayload.update({
    where: { id: rawPayloadId },
    data: { processStatus: 'PENDING', processedAt: null, errorMessage: null },
  });

  const counters: ImportCounters = { inserted: 0, updated: 0, skipped: 0, failed: 0 };
  try {
    if (raw.scope === 'tim_matriks') {
      await transformTimMatriks(prisma, raw.payload, counters);
    } else {
      await transformProyek(prisma, raw.payload, counters);
    }
    const status = counters.failed > 0 ? 'PARTIAL' : 'OK';
    await prisma.kipappRawPayload.update({
      where: { id: rawPayloadId },
      data: { processStatus: status, processedAt: new Date() },
    });
    await prisma.kipappImportBatch.update({
      where: { id: raw.batchId },
      data: {
        status,
        finishedAt: new Date(),
        inserted: counters.inserted,
        updated: counters.updated,
        skipped: counters.skipped,
        failed: counters.failed,
      },
    });
    return { batchId: raw.batchId, rawPayloadId, status, counters };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Reprocess failed';
    await prisma.kipappRawPayload.update({
      where: { id: rawPayloadId },
      data: { processStatus: 'ERROR', processedAt: new Date(), errorMessage: message },
    });
    return {
      batchId: raw.batchId,
      rawPayloadId,
      status: 'ERROR',
      counters: { ...counters, failed: counters.failed + 1 },
      errorMessage: message,
    };
  }
}


export async function importKipappPayload(
  prisma: PrismaClient,
  input: {
    scope: 'tim_matriks' | 'proyek';
    source: string;
    payload: unknown;
    externalKey?: string;
    createdById?: string;
  },
): Promise<ImportResult> {
  const counters: ImportCounters = { inserted: 0, updated: 0, skipped: 0, failed: 0 };
  const payloadHash = hashKipappPayload(input.payload);

  const duplicate = await prisma.kipappRawPayload.findFirst({
    where: { payloadHash, processStatus: 'OK' },
  });
  if (duplicate) {
    return {
      batchId: duplicate.batchId,
      rawPayloadId: duplicate.id,
      status: 'OK',
      counters: { ...counters, skipped: 1 },
    };
  }

  const batch = await prisma.kipappImportBatch.create({
    data: {
      source: input.source,
      scope: input.scope,
      startedAt: new Date(),
      status: 'RUNNING',
      rawCount: 1,
      createdById: input.createdById,
    },
  });

  const raw = await prisma.kipappRawPayload.create({
    data: {
      batchId: batch.id,
      scope: input.scope,
      externalKey: input.externalKey,
      payload: input.payload as object,
      payloadHash,
      receivedAt: new Date(),
      processStatus: 'PENDING',
    },
  });

  try {
    if (input.scope === 'tim_matriks') {
      await transformTimMatriks(prisma, input.payload, counters);
    } else {
      await transformProyek(prisma, input.payload, counters);
    }

    const status = counters.failed > 0 ? 'PARTIAL' : 'OK';
    await prisma.kipappRawPayload.update({
      where: { id: raw.id },
      data: { processStatus: status, processedAt: new Date() },
    });
    await prisma.kipappImportBatch.update({
      where: { id: batch.id },
      data: {
        status,
        finishedAt: new Date(),
        inserted: counters.inserted,
        updated: counters.updated,
        skipped: counters.skipped,
        failed: counters.failed,
      },
    });

    return { batchId: batch.id, rawPayloadId: raw.id, status, counters };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Import failed';
    await prisma.kipappRawPayload.update({
      where: { id: raw.id },
      data: { processStatus: 'ERROR', processedAt: new Date(), errorMessage: message },
    });
    await prisma.kipappImportBatch.update({
      where: { id: batch.id },
      data: { status: 'ERROR', finishedAt: new Date(), errorMessage: message, failed: 1 },
    });
    return {
      batchId: batch.id,
      rawPayloadId: raw.id,
      status: 'ERROR',
      counters: { ...counters, failed: counters.failed + 1 },
      errorMessage: message,
    };
  }
}
