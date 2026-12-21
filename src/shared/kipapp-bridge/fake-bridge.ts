/**
 * Modul: Fake/Fixture implementasi `KipappBridge`.
 * Tanggung jawab: Memungkinkan pengujian otomatis dan uji coba lokal (`NODE_ENV=development`)
 * tanpa memasang ekstensi Chrome asli atau menyentuh server KIPAPP.
 */

import {
  KIPAPP_BRIDGE_PROTOCOL_VERSION,
  KIPAPP_EXTENSION_VERSION,
  type KipappBridgeResponse,
  type KipappCapability,
  type PingResponseData,
} from './protocol';
import type { KipappBridge } from './bridge';

export interface FakeKipappBridgeOptions {
  state?: 'connected' | 'unavailable';
  version?: string;
  protocolVersion?: number;
  capabilities?: KipappCapability[];
}

export class FakeKipappBridge implements KipappBridge {
  private response: KipappBridgeResponse<PingResponseData>;
  private pingHandler?: () => Promise<KipappBridgeResponse<PingResponseData>>;

  constructor(options: FakeKipappBridgeOptions = {}) {
    if (options.state === 'unavailable') {
      this.response = {
        ok: false,
        error: {
          code: 'EXTENSION_UNAVAILABLE',
          message: 'Ekstensi KIPAPP belum terpasang.',
        },
      };
    } else {
      this.response = {
        ok: true,
        data: {
          version: options.version ?? KIPAPP_EXTENSION_VERSION,
          protocolVersion: options.protocolVersion ?? KIPAPP_BRIDGE_PROTOCOL_VERSION,
          capabilities: options.capabilities ?? ['PING'],
        },
      };
    }
  }

  setConnected(
    version = KIPAPP_EXTENSION_VERSION,
    capabilities: KipappCapability[] = ['PING'],
    protocolVersion = KIPAPP_BRIDGE_PROTOCOL_VERSION,
  ): void {
    this.pingHandler = undefined;
    this.response = {
      ok: true,
      data: { version, protocolVersion, capabilities },
    };
  }

  setUnavailable(message = 'Ekstensi KIPAPP belum terpasang.'): void {
    this.pingHandler = undefined;
    this.response = {
      ok: false,
      error: { code: 'EXTENSION_UNAVAILABLE', message },
    };
  }

  setPingHandler(handler: () => Promise<KipappBridgeResponse<PingResponseData>>): void {
    this.pingHandler = handler;
  }

  async ping(): Promise<KipappBridgeResponse<PingResponseData>> {
    if (this.pingHandler) {
      return this.pingHandler();
    }
    return this.response;
  }
}
