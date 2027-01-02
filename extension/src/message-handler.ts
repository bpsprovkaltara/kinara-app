/**
 * Modul: Handler pesan background ekstensi KIPAPP (Manifest V3).
 * Tanggung jawab: Memvalidasi origin Web Kinara, menyaring perintah allowlist,
 * dan merespons PING handshake tanpa pernah menyentuh kredensial Kinara.
 */

import {
  KIPAPP_BRIDGE_COMMANDS,
  KIPAPP_IMPORT_SCOPES,
  isAllowedOrigin,
  type FetchImportScopeParams,
  type FetchImportScopeResponseData,
  type FetchOwnSkpResponseData,
  type KipappActiveProfile,
  type KipappBridgeCommand,
  type KipappBridgeResponse,
  type KipappCapability,
  type KipappImportScope,
  type PingResponseData,
  type KipappSkpRef,
  type ListPelaksanaanResponseData,
  type SavePelaksanaanPayload,
  type SavePelaksanaanResponseData,
} from '../../src/shared/kipapp-bridge/protocol';
import type { KipappAdapter } from './kipapp-adapter';

export interface ExtensionMessageSender {
  origin?: string;
  url?: string;
}

export interface ExtensionMessageHandlerOptions {
  version: string;
  protocolVersion: number;
  capabilities: KipappCapability[];
  allowedOrigins: readonly string[];
  kipappAdapter?: KipappAdapter;
}

export type ExtensionMessageResponse = KipappBridgeResponse<
  | PingResponseData
  | KipappActiveProfile
  | FetchImportScopeResponseData
  | FetchOwnSkpResponseData
  | ListPelaksanaanResponseData
  | SavePelaksanaanResponseData
  | null
>;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const MAX_TEXT = 5000;

/** Teks wajib dari payload pesan; `null` bila kosong, terlalu panjang, atau bukan teks. */
function requiredText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_TEXT ? trimmed : null;
}

function parseSkpRef(record: Record<string, unknown>): KipappSkpRef | null {
  const skpId = requiredText(record.skpId);
  const tahun = record.tahun;
  return skpId && typeof tahun === 'number' && Number.isInteger(tahun) && tahun >= 2000
    ? { tahun, skpId }
    : null;
}

function parseSavePelaksanaan(record: Record<string, unknown>): SavePelaksanaanPayload | null {
  const ref = parseSkpRef(record);
  const rkId = requiredText(record.rkId);
  const kegiatan = requiredText(record.kegiatan);
  const capaian = requiredText(record.capaian);
  const { tanggal, tanggalSelesai, progres, dataDukung, externalId, masukCapaianSkp } = record;
  if (
    !ref ||
    !rkId ||
    !kegiatan ||
    !capaian ||
    typeof tanggal !== 'string' ||
    !ISO_DATE_RE.test(tanggal) ||
    typeof tanggalSelesai !== 'string' ||
    !ISO_DATE_RE.test(tanggalSelesai) ||
    tanggal > tanggalSelesai ||
    typeof progres !== 'number' ||
    !(progres >= 0 && progres <= 100) ||
    typeof masukCapaianSkp !== 'boolean' ||
    !(dataDukung === null || requiredText(dataDukung)) ||
    !(externalId === null || requiredText(externalId))
  ) {
    return null;
  }
  return {
    ...ref,
    rkId,
    kegiatan,
    capaian,
    tanggal,
    tanggalSelesai,
    progres,
    masukCapaianSkp,
    dataDukung: requiredText(dataDukung),
    externalId: requiredText(externalId),
  };
}

const ALLOWED_COMMAND_SET = new Set<string>(KIPAPP_BRIDGE_COMMANDS);
const ALLOWED_IMPORT_SCOPE_SET = new Set<string>(KIPAPP_IMPORT_SCOPES);

function parseFetchImportScopeParams(payload: unknown): FetchImportScopeParams | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return null;
  }
  const record = payload as Record<string, unknown>;
  if (typeof record.scope !== 'string' || !ALLOWED_IMPORT_SCOPE_SET.has(record.scope)) {
    return null;
  }
  if (typeof record.tahun !== 'number' || !Number.isInteger(record.tahun) || record.tahun < 2000) {
    return null;
  }
  if (record.timkerjaid !== undefined && typeof record.timkerjaid !== 'string') {
    return null;
  }
  if (
    record.periodeid !== undefined &&
    typeof record.periodeid !== 'string' &&
    typeof record.periodeid !== 'number'
  ) {
    return null;
  }

  return {
    scope: record.scope as KipappImportScope,
    tahun: record.tahun,
    ...(record.timkerjaid !== undefined ? { timkerjaid: record.timkerjaid } : {}),
    ...(record.periodeid !== undefined ? { periodeid: record.periodeid } : {}),
  };
}

function resolveSenderOrigin(sender: ExtensionMessageSender | undefined): string | undefined {
  if (!sender) return undefined;
  if (sender.origin) return sender.origin;
  if (!sender.url) return undefined;
  try {
    return new URL(sender.url).origin;
  } catch {
    return undefined;
  }
}

/**
 * Buat handler pesan eksternal yang murni (mudah diuji tanpa runtime Chrome).
 */
export function createExtensionMessageHandler(options: ExtensionMessageHandlerOptions) {
  const capabilitySet = new Set<KipappCapability>(options.capabilities);

  return async function handleExternalMessage(
    message: unknown,
    sender?: ExtensionMessageSender,
  ): Promise<ExtensionMessageResponse> {
    const senderOrigin = resolveSenderOrigin(sender);
    if (!isAllowedOrigin(senderOrigin, options.allowedOrigins)) {
      return {
        ok: false,
        error: {
          code: 'UNAUTHORIZED_ORIGIN',
          message: 'Origin pengirim tidak diizinkan mengakses jembatan KIPAPP.',
        },
      };
    }

    if (
      typeof message !== 'object' ||
      message === null ||
      typeof (message as { type?: unknown }).type !== 'string'
    ) {
      return {
        ok: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'Format pesan jembatan KIPAPP tidak valid.',
        },
      };
    }

    const command = (message as { type: string }).type;
    if (!ALLOWED_COMMAND_SET.has(command)) {
      return {
        ok: false,
        error: {
          code: 'UNKNOWN_COMMAND',
          message: `Perintah "${command}" tidak dikenali oleh jembatan KIPAPP.`,
        },
      };
    }

    const typedCommand = command as KipappBridgeCommand;
    if (typedCommand === 'PING') {
      return {
        ok: true,
        data: {
          version: options.version,
          protocolVersion: options.protocolVersion,
          capabilities: [...options.capabilities],
        },
      };
    }

    if (!capabilitySet.has(typedCommand)) {
      return {
        ok: false,
        error: {
          code: 'UNSUPPORTED_COMMAND',
          message: `Perintah "${typedCommand}" belum tersedia pada ekstensi versi ${options.version}.`,
        },
      };
    }

    const adapter = options.kipappAdapter;
    if (!adapter) {
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Adapter KIPAPP belum dikonfigurasi pada ekstensi.',
        },
      };
    }

    const rawPayload = (message as { payload?: unknown }).payload;
    const payload = (
      typeof rawPayload === 'object' && rawPayload !== null && !Array.isArray(rawPayload) ? rawPayload : {}
    ) as Record<string, unknown>;
    const invalid = (detail: string): ExtensionMessageResponse => ({
      ok: false,
      error: { code: 'INVALID_REQUEST', message: `Parameter ${typedCommand} tidak valid (${detail}).` },
    });
    const ref = parseSkpRef(payload);

    switch (typedCommand) {
      case 'GET_ACTIVE_PROFILE':
        return adapter.getActiveProfile();
      case 'FETCH_IMPORT_SCOPE': {
        const params = parseFetchImportScopeParams(rawPayload);
        return params ? adapter.fetchImportScope(params) : invalid('wajib scope dan tahun');
      }
      case 'FETCH_OWN_SKP': {
        const { tahun } = payload;
        return typeof tahun === 'number' && Number.isInteger(tahun) && tahun >= 2000
          ? adapter.fetchOwnSkp({ tahun })
          : invalid('wajib tahun');
      }
      case 'LIST_PELAKSANAAN':
        return ref ? adapter.listPelaksanaan(ref) : invalid('wajib tahun dan skpId');
      case 'SAVE_PELAKSANAAN': {
        const params = parseSavePelaksanaan(payload);
        return params ? adapter.savePelaksanaan(params) : invalid('isian Pelaksanaan tidak lengkap');
      }
      case 'DELETE_PELAKSANAAN': {
        const externalId = requiredText(payload.externalId);
        return ref && externalId
          ? adapter.deletePelaksanaan({ ...ref, externalId })
          : invalid('wajib tahun, skpId, dan externalId');
      }
      case 'CREATE_RK_TAMBAHAN': {
        const nama = requiredText(payload.nama);
        return ref && nama ? adapter.createRkTambahan({ ...ref, nama }) : invalid('wajib tahun, skpId, dan nama');
      }
      case 'CREATE_IKI': {
        const rkId = requiredText(payload.rkId);
        const teks = requiredText(payload.teks);
        return ref && rkId && teks
          ? adapter.createIki({ ...ref, rkId, teks })
          : invalid('wajib tahun, skpId, rkId, dan teks');
      }
    }
  };
}
