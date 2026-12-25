/**
 * Harness test HTTP: memanggil route handler App Router secara langsung dengan
 * `auth()` di-mock dan PostgreSQL `kinara_test` asli, serta fixture organisasi
 * lengkap (aktor per role + pohon perencanaan Periode → Aktivitas).
 */
import { NextRequest } from 'next/server';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createTestPegawai, createTestPeriode, createTestTim, createTestUnitKerja, createTestUser } from './test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';

export type RouteResult = { status: number; json: () => Promise<unknown> };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- handler route Next punya signature beragam
export type RouteHandler = (req: NextRequest, ctx?: any) => Promise<RouteResult | Response>;

export type Actor = {
  id: string;
  userId: string;
  role: string;
  nip: string;
  unitKerja: { id: string; code: string; name: string };
};

/** Bentuk session NextAuth yang dibaca route (lihat `interface-adapters/http/session.ts`). */
export function sessionFor(actor: Actor) {
  return {
    user: {
      id: actor.userId,
      email: `${actor.id}@example.com`,
      name: `HTTP ${actor.role}`,
      pegawai: {
        id: actor.id,
        nip: actor.nip,
        namaLengkap: `HTTP ${actor.role}`,
        jabatan: 'Statistisi',
        role: actor.role,
        unitKerja: actor.unitKerja,
      },
    },
  };
}

type InvokeOptions = {
  method?: string;
  path?: string;
  body?: unknown;
  params?: Record<string, string | string[]>;
  headers?: Record<string, string>;
};

/** Panggil handler; mengembalikan status dan body JSON (null bila bukan JSON). */
export async function invoke(handler: RouteHandler, options: InvokeOptions = {}) {
  const { method = 'GET', path = '/api/v1/test', body, params, headers } = options;
  const req = new NextRequest(`http://localhost${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await handler(req, params ? { params: Promise.resolve(params) } : undefined);
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  const resHeaders = (res as { headers?: Headers }).headers ?? new Headers();
  return { status: res.status, headers: resHeaders, json: json as { success?: boolean; data?: any; error?: string; code?: string; total?: number; [meta: string]: any } };
}

let seq = 0;
const uniq = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

/** Buat pegawai beserta user-nya dengan role tertentu di unit kerja tertentu. */
export async function createActor(
  prisma: PrismaClient,
  unitKerja: Actor['unitKerja'],
  role: string,
  overrides: Record<string, unknown> = {},
): Promise<Actor> {
  const key = uniq();
  const user = await createTestUser(prisma, { email: `test-${key}@example.com`, name: `Test ${role}` });
  const nip = `99${Date.now().toString().slice(-10)}${String(seq++).padStart(6, '0')}`.slice(0, 18);
  const pegawai = await createTestPegawai(prisma, user.id, {
    unitKerjaId: unitKerja.id,
    role,
    nip,
    email: `test-pegawai-${key}@example.com`,
    namaLengkap: `Pegawai HTTP ${role} ${key}`,
    ...overrides,
  });
  return { id: pegawai.id, userId: user.id, role, nip, unitKerja };
}

export type OrgFixture = Awaited<ReturnType<typeof createOrgFixture>>;

/**
 * Satu unit kerja dengan aktor KEPALA, UMUM, atasan langsung (role PEGAWAI,
 * bukan anggota tim), ketua tim, anggota, dan pegawai luar tim, plus pohon perencanaan milik tim tersebut.
 */
export async function createOrgFixture(prisma: PrismaClient, label = 'A') {
  const unit = await createTestUnitKerja(prisma, { name: `Unit HTTP ${label}` });
  const unitKerja = { id: unit.id, code: unit.code, name: unit.name };
  const kepala = await createActor(prisma, unitKerja, 'KEPALA');
  const umum = await createActor(prisma, unitKerja, 'UMUM');
  const atasan = await createActor(prisma, unitKerja, 'PEGAWAI');
  const ketua = await createActor(prisma, unitKerja, 'PEGAWAI', { atasanId: atasan.id });
  const anggota = await createActor(prisma, unitKerja, 'PEGAWAI', { atasanId: atasan.id });
  const outsider = await createActor(prisma, unitKerja, 'PEGAWAI');

  const periode = await createTestPeriode(prisma, { name: `Periode HTTP ${label}` });
  const tim = await createTestTim(prisma, { name: `Tim HTTP ${label}`, unitKerjaId: unit.id, periodeId: periode.id });
  await addTeamMembership(prisma, { timId: tim.id, pegawaiId: ketua.id, isKetua: true });
  await addTeamMembership(prisma, { timId: tim.id, pegawaiId: anggota.id, isKetua: false });
  const iku = await prisma.iKU.create({
    data: {
      periodeId: periode.id,
      timId: tim.id,
      unitKerjaId: unit.id,
      code: `IKU-HTTP-${label}-${uniq()}`,
      name: `IKU HTTP ${label}`,
      target: 100,
      sortOrder: 1,
    },
  });
  const rkKetua = await prisma.rKKetua.create({
    data: { ikuId: iku.id, timId: tim.id, code: `RKK-HTTP-${uniq()}`, name: `RK Ketua HTTP ${label}`, status: 'DRAFT' },
  });
  const proyek = await prisma.proyek.create({
    data: {
      rkKetuaId: rkKetua.id,
      code: `PRJ-HTTP-${uniq()}`,
      name: `Proyek HTTP ${label}`,
      status: 'BERJALAN',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      pics: { create: { pegawaiId: ketua.id, isPrimary: true } },
    },
  });
  const rkAnggota = await prisma.rKAnggota.create({
    data: {
      proyekId: proyek.id,
      code: `RKA-HTTP-${uniq()}`,
      name: `RK Anggota HTTP ${label}`,
      status: 'DRAFT',
      anggota: { create: { pegawaiId: anggota.id } },
    },
  });
  const kegiatan = await prisma.kegiatan.create({
    data: { proyekId: proyek.id, code: `KEG-HTTP-${uniq()}`, name: `Kegiatan HTTP ${label}` },
  });
  const aktivitas = await prisma.aktivitas.create({
    data: {
      rkAnggotaId: rkAnggota.id,
      kegiatanId: kegiatan.id,
      code: `ACT-HTTP-${uniq()}`,
      name: `Aktivitas HTTP ${label}`,
      status: 'TODO',
    },
  });

  return { unit, unitKerja, kepala, umum, atasan, ketua, anggota, outsider, periode, tim, iku, rkKetua, proyek, rkAnggota, kegiatan, aktivitas };
}

export { uniq };
