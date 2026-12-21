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
  type KipappActiveProfile,
  type KipappBridgeCommand,
  type KipappBridgeResponse,
  type KipappCapability,
  type KipappImportScope,
  type PingResponseData,
  type PushPelaksanaanSegmentPayload,
  type PushPelaksanaanSegmentResponseData,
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
  | PushPelaksanaanSegmentResponseData
>;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parsePushPelaksanaanPayload(raw: unknown): PushPelaksanaanSegmentPayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.kipappRkId !== 'string' ||
    candidate.kipappRkId.trim().length === 0 ||
    typeof candidate.segmentStart !== 'string' ||
    !ISO_DATE_RE.test(candidate.segmentStart) ||
    typeof candidate.segmentEnd !== 'string' ||
    !ISO_DATE_RE.test(candidate.segmentEnd) ||
    typeof candidate.title !== 'string' ||
    candidate.title.trim().length === 0
  ) {
    return null;
  }

  return {
    kipappRkId: candidate.kipappRkId.trim(),
    segmentStart: candidate.segmentStart,
    segmentEnd: candidate.segmentEnd,
    title: candidate.title.trim(),
    description: typeof candidate.description === 'string' ? candidate.description : null,
    buktiDukungUrl: typeof candidate.buktiDukungUrl === 'string' ? candidate.buktiDukungUrl : null,
    externalId:
      typeof candidate.externalId === 'string' && candidate.externalId.trim().length > 0
        ? candidate.externalId.trim()
        : null,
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

    if (typedCommand === 'GET_ACTIVE_PROFILE') {
      if (!options.kipappAdapter) {
        return {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Adapter KIPAPP belum dikonfigurasi pada ekstensi.',
          },
        };
      }
      return options.kipappAdapter.getActiveProfile();
    }

    if (typedCommand === 'FETCH_IMPORT_SCOPE') {
      if (!options.kipappAdapter) {
        return {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Adapter KIPAPP belum dikonfigurasi pada ekstensi.',
          },
        };
      }
      const params = parseFetchImportScopeParams((message as { payload?: unknown }).payload);
      if (!params) {
        return {
          ok: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'Parameter FETCH_IMPORT_SCOPE tidak valid (wajib scope dan tahun).',
          },
        };
      }
      return options.kipappAdapter.fetchImportScope(params);
    }

    if (typedCommand === 'PUSH_PELAKSANAAN_SEGMENT') {
      if (!options.kipappAdapter) {
        return {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Adapter KIPAPP belum dikonfigurasi pada ekstensi.',
          },
        };
      }
      const payload = parsePushPelaksanaanPayload((message as { payload?: unknown }).payload);
      if (!payload) {
        return {
          ok: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'Payload PUSH_PELAKSANAAN_SEGMENT tidak lengkap atau tidak valid.',
          },
        };
      }
      return options.kipappAdapter.pushPelaksanaanSegment(payload);
    }

    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_COMMAND',
        message: `Perintah "${typedCommand}" belum memiliki implementasi.`,
      },
    };
  };
}
