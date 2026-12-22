/**
 * Modul: Fake/Fixture implementasi `KipappBridge`.
 * Tanggung jawab: Memungkinkan pengujian otomatis dan uji coba lokal (`NODE_ENV=development`)
 * tanpa memasang ekstensi Chrome asli atau menyentuh server KIPAPP.
 */

import {
  KIPAPP_BRIDGE_PROTOCOL_VERSION,
  KIPAPP_EXTENSION_VERSION,
  type FetchImportScopeParams,
  type FetchImportScopeResponseData,
  type KipappActiveProfile,
  type KipappBridgeErrorCode,
  type KipappBridgeResponse,
  type KipappCapability,
  type KipappImportScope,
  type PingResponseData,
  type PushPelaksanaanSegmentPayload,
  type PushPelaksanaanSegmentResponseData,
} from './protocol';
import type { KipappBridge } from './bridge';

export interface FakeKipappBridgeOptions {
  state?: 'connected' | 'unavailable';
  version?: string;
  protocolVersion?: number;
  capabilities?: KipappCapability[];
  activeProfile?: KipappActiveProfile | null;
  activeProfileResponse?: KipappBridgeResponse<KipappActiveProfile>;
  importScopePayloads?: Partial<Record<KipappImportScope, unknown[]>>;
  importScopeResponses?: Partial<
    Record<KipappImportScope, KipappBridgeResponse<FetchImportScopeResponseData>>
  >;
  pushPelaksanaanHandler?: (
    payload: PushPelaksanaanSegmentPayload,
  ) => Promise<KipappBridgeResponse<PushPelaksanaanSegmentResponseData>>;
}

const DEFAULT_CAPABILITIES: KipappCapability[] = [
  'PING',
  'GET_ACTIVE_PROFILE',
  'FETCH_IMPORT_SCOPE',
  'PUSH_PELAKSANAAN_SEGMENT',
];

export class FakeKipappBridge implements KipappBridge {
  private response: KipappBridgeResponse<PingResponseData>;
  private pingHandler?: () => Promise<KipappBridgeResponse<PingResponseData>>;
  private activeProfileResponse: KipappBridgeResponse<KipappActiveProfile>;
  private activeProfileHandler?: () => Promise<KipappBridgeResponse<KipappActiveProfile>>;
  private importScopePayloads: Partial<Record<KipappImportScope, unknown[]>>;
  private importScopeResponses: Partial<
    Record<KipappImportScope, KipappBridgeResponse<FetchImportScopeResponseData>>
  >;
  private fetchImportScopeHandler?: (
    params: FetchImportScopeParams,
  ) => Promise<KipappBridgeResponse<FetchImportScopeResponseData>>;
  private pushPelaksanaanHandler?: (
    payload: PushPelaksanaanSegmentPayload,
  ) => Promise<KipappBridgeResponse<PushPelaksanaanSegmentResponseData>>;
  private pushSeq = 1;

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
          capabilities: options.capabilities ?? [...DEFAULT_CAPABILITIES],
        },
      };
    }

    if (options.activeProfileResponse) {
      this.activeProfileResponse = options.activeProfileResponse;
    } else if (options.activeProfile) {
      this.activeProfileResponse = { ok: true, data: options.activeProfile };
    } else {
      this.activeProfileResponse = {
        ok: false,
        error: {
          code: 'UNAUTHENTICATED_KIPAPP',
          message: 'Sesi KIPAPP belum login atau sudah kedaluwarsa.',
        },
      };
    }

    this.importScopePayloads = { ...(options.importScopePayloads ?? {}) };
    this.importScopeResponses = { ...(options.importScopeResponses ?? {}) };
    this.pushPelaksanaanHandler = options.pushPelaksanaanHandler;
  }

  setConnected(
    version = KIPAPP_EXTENSION_VERSION,
    capabilities: KipappCapability[] = [...DEFAULT_CAPABILITIES],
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

  setActiveProfile(profile: KipappActiveProfile): void {
    this.activeProfileHandler = undefined;
    this.activeProfileResponse = { ok: true, data: profile };
  }

  setUnauthenticatedKipapp(
    message = 'Sesi KIPAPP belum login atau sudah kedaluwarsa.',
  ): void {
    this.activeProfileHandler = undefined;
    this.activeProfileResponse = {
      ok: false,
      error: { code: 'UNAUTHENTICATED_KIPAPP', message },
    };
  }

  setActiveProfileError(code: KipappBridgeErrorCode, message: string): void {
    this.activeProfileHandler = undefined;
    this.activeProfileResponse = {
      ok: false,
      error: { code, message },
    };
  }

  setActiveProfileHandler(
    handler: () => Promise<KipappBridgeResponse<KipappActiveProfile>>,
  ): void {
    this.activeProfileHandler = handler;
  }

  setImportScopePayload(scope: KipappImportScope, payload: unknown[]): void {
    this.fetchImportScopeHandler = undefined;
    delete this.importScopeResponses[scope];
    this.importScopePayloads[scope] = payload;
  }

  setImportScopeError(
    scope: KipappImportScope,
    code: KipappBridgeErrorCode,
    message: string,
  ): void {
    this.fetchImportScopeHandler = undefined;
    this.importScopeResponses[scope] = { ok: false, error: { code, message } };
  }

  setFetchImportScopeHandler(
    handler: (
      params: FetchImportScopeParams,
    ) => Promise<KipappBridgeResponse<FetchImportScopeResponseData>>,
  ): void {
    this.fetchImportScopeHandler = handler;
  }

  setPushPelaksanaanHandler(
    handler: (
      payload: PushPelaksanaanSegmentPayload,
    ) => Promise<KipappBridgeResponse<PushPelaksanaanSegmentResponseData>>,
  ): void {
    this.pushPelaksanaanHandler = handler;
  }

  async ping(): Promise<KipappBridgeResponse<PingResponseData>> {
    if (this.pingHandler) {
      return this.pingHandler();
    }
    return this.response;
  }

  async getActiveProfile(): Promise<KipappBridgeResponse<KipappActiveProfile>> {
    if (this.activeProfileHandler) {
      return this.activeProfileHandler();
    }
    return this.activeProfileResponse;
  }

  async fetchImportScope(
    params: FetchImportScopeParams,
  ): Promise<KipappBridgeResponse<FetchImportScopeResponseData>> {
    if (this.fetchImportScopeHandler) {
      return this.fetchImportScopeHandler(params);
    }

    const explicit = this.importScopeResponses[params.scope];
    if (explicit) {
      return explicit;
    }

    const timSuffix = params.timkerjaid ? `:${params.timkerjaid}` : '';
    return {
      ok: true,
      data: {
        scope: params.scope,
        tahun: params.tahun,
        payload: this.importScopePayloads[params.scope] ?? [],
        externalKey: `kipapp:${params.scope}:${params.tahun}${timSuffix}`,
      },
    };
  }

  async pushPelaksanaanSegment(
    payload: PushPelaksanaanSegmentPayload,
  ): Promise<KipappBridgeResponse<PushPelaksanaanSegmentResponseData>> {
    if (this.pushPelaksanaanHandler) {
      return this.pushPelaksanaanHandler(payload);
    }
    if (payload.externalId) {
      return {
        ok: true,
        data: {
          externalId: payload.externalId,
          operation: 'update',
        },
      };
    }
    const generatedId = `fake-keg-${this.pushSeq++}`;
    return {
      ok: true,
      data: {
        externalId: generatedId,
        operation: 'create',
      },
    };
  }
}
