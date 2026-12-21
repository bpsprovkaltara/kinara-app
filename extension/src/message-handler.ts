/**
 * Modul: Handler pesan background ekstensi KIPAPP (Manifest V3).
 * Tanggung jawab: Memvalidasi origin Web Kinara, menyaring perintah allowlist,
 * dan merespons PING handshake tanpa pernah menyentuh kredensial Kinara.
 */

import {
  KIPAPP_BRIDGE_COMMANDS,
  isAllowedOrigin,
  type KipappActiveProfile,
  type KipappBridgeCommand,
  type KipappBridgeResponse,
  type KipappCapability,
  type PingResponseData,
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
  PingResponseData | KipappActiveProfile
>;

const ALLOWED_COMMAND_SET = new Set<string>(KIPAPP_BRIDGE_COMMANDS);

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

    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_COMMAND',
        message: `Perintah "${typedCommand}" belum memiliki implementasi.`,
      },
    };
  };
}
