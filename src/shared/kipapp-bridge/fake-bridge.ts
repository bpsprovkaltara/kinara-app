/**
 * Modul: Fake/Fixture implementasi `KipappBridge`.
 * Tanggung jawab: Memungkinkan pengujian otomatis dan uji coba lokal (`NODE_ENV=development`)
 * tanpa memasang ekstensi Chrome asli atau menyentuh server KIPAPP.
 */

import {
  KIPAPP_BRIDGE_PROTOCOL_VERSION,
  KIPAPP_EXTENSION_VERSION,
  KIPAPP_SKP_STATUS_TERBUKA,
  isSkpTerbuka,
  type FetchImportScopeParams,
  type FetchImportScopeResponseData,
  type FetchOwnSkpParams,
  type FetchOwnSkpResponseData,
  type KipappActiveProfile,
  type KipappBridgeErrorCode,
  type KipappBridgeResponse,
  type KipappCapability,
  type KipappImportScope,
  type PingResponseData,
  type CreateIkiPayload,
  type CreateRkTambahanPayload,
  type DeletePelaksanaanPayload,
  type KipappPelaksanaan,
  type KipappSkpRef,
  type ListPelaksanaanResponseData,
  type SavePelaksanaanPayload,
  type SavePelaksanaanResponseData,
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
  savePelaksanaanHandler?: SavePelaksanaanHandler;
}

type SavePelaksanaanHandler = (
  payload: SavePelaksanaanPayload,
) => Promise<KipappBridgeResponse<SavePelaksanaanResponseData>>;

const DEFAULT_CAPABILITIES: KipappCapability[] = [
  'PING',
  'GET_ACTIVE_PROFILE',
  'FETCH_IMPORT_SCOPE',
  'FETCH_OWN_SKP',
  'LIST_PELAKSANAAN',
  'SAVE_PELAKSANAAN',
  'DELETE_PELAKSANAAN',
  'CREATE_RK_TAMBAHAN',
  'CREATE_IKI',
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
  private fetchOwnSkpHandler: (
    params: FetchOwnSkpParams,
  ) => Promise<KipappBridgeResponse<FetchOwnSkpResponseData>> = async ({ tahun }) => ({
    ok: true,
    data: { tahun, skp: [] },
  });
  private savePelaksanaanHandler?: SavePelaksanaanHandler;
  private nextWriteError: KipappBridgeResponse<never> | null = null;
  private saveSeq = 1;
  /** Isi KIPAPP tiruan per SKP; tes boleh mengisinya langsung. */
  readonly pelaksanaan = new Map<string, KipappPelaksanaan[]>();
  skpStatus = KIPAPP_SKP_STATUS_TERBUKA;
  readonly createdRk: CreateRkTambahanPayload[] = [];
  readonly createdIki: CreateIkiPayload[] = [];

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
    this.savePelaksanaanHandler = options.savePelaksanaanHandler;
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

  setFetchOwnSkpHandler(
    handler: (params: FetchOwnSkpParams) => Promise<KipappBridgeResponse<FetchOwnSkpResponseData>>,
  ): void {
    this.fetchOwnSkpHandler = handler;
  }

  setSavePelaksanaanHandler(handler: SavePelaksanaanHandler): void {
    this.savePelaksanaanHandler = handler;
  }

  /** Perintah tulis berikutnya gagal satu kali dengan galat ini. */
  failNextWrite(code: KipappBridgeErrorCode, message: string): void {
    this.nextWriteError = { ok: false, error: { code, message } };
  }

  private takeWriteError(): KipappBridgeResponse<never> | null {
    const error = this.nextWriteError;
    this.nextWriteError = null;
    return error;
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

  async fetchOwnSkp(
    params: FetchOwnSkpParams,
  ): Promise<KipappBridgeResponse<FetchOwnSkpResponseData>> {
    return this.fetchOwnSkpHandler(params);
  }

  async listPelaksanaan({
    skpId,
  }: KipappSkpRef): Promise<KipappBridgeResponse<ListPelaksanaanResponseData>> {
    return {
      ok: true,
      data: {
        status: this.skpStatus,
        bisaDiubah: isSkpTerbuka(this.skpStatus),
        pelaksanaan: [...(this.pelaksanaan.get(skpId) ?? [])],
      },
    };
  }

  async savePelaksanaan(
    payload: SavePelaksanaanPayload,
  ): Promise<KipappBridgeResponse<SavePelaksanaanResponseData>> {
    if (this.savePelaksanaanHandler) return this.savePelaksanaanHandler(payload);
    const error = this.takeWriteError();
    if (error) return error;

    const rows = this.pelaksanaan.get(payload.skpId) ?? [];
    if (payload.externalId && !rows.some((row) => row.id === payload.externalId)) {
      return { ok: false, error: { code: 'NOT_FOUND', message: 'Pelaksanaan tidak ada di KIPAPP.' } };
    }
    const id = payload.externalId ?? `fake-keg-${this.saveSeq++}`;
    const row: KipappPelaksanaan = {
      id,
      rkId: payload.rkId,
      kegiatan: payload.kegiatan,
      tanggal: payload.tanggal,
      tanggalSelesai: payload.tanggalSelesai,
      sudahDikirim: false,
    };
    this.pelaksanaan.set(payload.skpId, [...rows.filter((item) => item.id !== id), row]);
    return {
      ok: true,
      data: { externalId: id, operation: payload.externalId ? 'update' : 'create' },
    };
  }

  async deletePelaksanaan({
    skpId,
    externalId,
  }: DeletePelaksanaanPayload): Promise<KipappBridgeResponse<null>> {
    const error = this.takeWriteError();
    if (error) return error;
    const rows = this.pelaksanaan.get(skpId) ?? [];
    this.pelaksanaan.set(skpId, rows.filter((row) => row.id !== externalId));
    return { ok: true, data: null };
  }

  async createRkTambahan(payload: CreateRkTambahanPayload): Promise<KipappBridgeResponse<null>> {
    const error = this.takeWriteError();
    if (error) return error;
    this.createdRk.push(payload);
    return { ok: true, data: null };
  }

  async createIki(payload: CreateIkiPayload): Promise<KipappBridgeResponse<null>> {
    const error = this.takeWriteError();
    if (error) return error;
    this.createdIki.push(payload);
    return { ok: true, data: null };
  }
}
