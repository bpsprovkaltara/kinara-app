/**
 * Modul: Port abstraksi jembatan klien KIPAPP.
 * Tanggung jawab: Satu titik komunikasi Web Kinara ke ekstensi Chromium MV3,
 * dengan dukungan penyuntikan `FakeKipappBridge` pada pengujian otomatis dan
 * mode fixture opsional di `NODE_ENV=development`.
 */

import type { KipappExtensionConfig } from '@/shared/config/kipapp-extension';
import type {
  FetchImportScopeParams,
  FetchImportScopeResponseData,
  FetchOwnSkpParams,
  FetchOwnSkpResponseData,
  KipappActiveProfile,
  KipappBridgeRequest,
  KipappBridgeResponse,
  PingResponseData,
  CreateIkiPayload,
  CreateRkTambahanPayload,
  DeletePelaksanaanPayload,
  KipappSkpRef,
  ListPelaksanaanResponseData,
  SavePelaksanaanPayload,
  SavePelaksanaanResponseData,
} from './protocol';
import { FakeKipappBridge } from './fake-bridge';

/** Port utama jembatan klien KIPAPP. */
export interface KipappBridge {
  ping(): Promise<KipappBridgeResponse<PingResponseData>>;
  getActiveProfile(): Promise<KipappBridgeResponse<KipappActiveProfile>>;
  fetchImportScope(
    params: FetchImportScopeParams,
  ): Promise<KipappBridgeResponse<FetchImportScopeResponseData>>;
  fetchOwnSkp(params: FetchOwnSkpParams): Promise<KipappBridgeResponse<FetchOwnSkpResponseData>>;
  listPelaksanaan(ref: KipappSkpRef): Promise<KipappBridgeResponse<ListPelaksanaanResponseData>>;
  savePelaksanaan(
    payload: SavePelaksanaanPayload,
  ): Promise<KipappBridgeResponse<SavePelaksanaanResponseData>>;
  deletePelaksanaan(payload: DeletePelaksanaanPayload): Promise<KipappBridgeResponse<null>>;
  createRkTambahan(payload: CreateRkTambahanPayload): Promise<KipappBridgeResponse<null>>;
  createIki(payload: CreateIkiPayload): Promise<KipappBridgeResponse<null>>;
}

/** Tiap perintah Pelaksanaan, RK, dan IKI memanggil KIPAPP beberapa kali: cek SKP, tulis, lalu baca ulang. */
const KIPAPP_WRITE_TIMEOUT_MS = 60_000;

export interface ChromeRuntimeTransport {
  lastError?: { message?: string };
  sendMessage: (
    extensionId: string,
    message: unknown,
    callback: (response: unknown) => void,
  ) => void;
}

export interface ChromeExtensionBridgeOptions {
  extensionId: string;
  timeoutMs?: number;
  getRuntime?: () => ChromeRuntimeTransport | undefined;
}

function getBrowserChromeRuntime(): ChromeRuntimeTransport | undefined {
  const globalChrome = (
    globalThis as { chrome?: { runtime?: Partial<ChromeRuntimeTransport> } }
  ).chrome;
  if (!globalChrome?.runtime || typeof globalChrome.runtime.sendMessage !== 'function') {
    return undefined;
  }
  return globalChrome.runtime as ChromeRuntimeTransport;
}

function isBridgeResponse<T>(value: unknown): value is KipappBridgeResponse<T> {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { ok?: unknown };
  return typeof candidate.ok === 'boolean';
}

/** Implementasi produksi jembatan KIPAPP lewat `chrome.runtime.sendMessage`. */
export class ChromeExtensionKipappBridge implements KipappBridge {
  private readonly extensionId: string;
  private readonly timeoutMs: number;
  private readonly getRuntime: () => ChromeRuntimeTransport | undefined;

  constructor(options: ChromeExtensionBridgeOptions) {
    this.extensionId = options.extensionId.trim();
    this.timeoutMs = options.timeoutMs ?? 2500;
    this.getRuntime = options.getRuntime ?? getBrowserChromeRuntime;
  }

  async ping(): Promise<KipappBridgeResponse<PingResponseData>> {
    return this.sendCommand<PingResponseData>({ type: 'PING' });
  }

  async getActiveProfile(): Promise<KipappBridgeResponse<KipappActiveProfile>> {
    return this.sendCommand<KipappActiveProfile>({ type: 'GET_ACTIVE_PROFILE' });
  }

  async fetchImportScope(
    params: FetchImportScopeParams,
  ): Promise<KipappBridgeResponse<FetchImportScopeResponseData>> {
    return this.sendCommand<FetchImportScopeResponseData>(
      { type: 'FETCH_IMPORT_SCOPE', payload: params },
      // Impor satker memanggil KIPAPP sekali per tim.
      Math.max(this.timeoutMs, 60_000),
    );
  }

  async fetchOwnSkp(
    params: FetchOwnSkpParams,
  ): Promise<KipappBridgeResponse<FetchOwnSkpResponseData>> {
    return this.sendCommand<FetchOwnSkpResponseData>(
      { type: 'FETCH_OWN_SKP', payload: params },
      // Satu sinkron memanggil KIPAPP belasan kali: cari ID pegawai, lalu RK dan IKI tiap triwulan.
      Math.max(this.timeoutMs, 60_000),
    );
  }

  async listPelaksanaan(
    payload: KipappSkpRef,
  ): Promise<KipappBridgeResponse<ListPelaksanaanResponseData>> {
    return this.sendCommand({ type: 'LIST_PELAKSANAAN', payload }, KIPAPP_WRITE_TIMEOUT_MS);
  }

  async savePelaksanaan(
    payload: SavePelaksanaanPayload,
  ): Promise<KipappBridgeResponse<SavePelaksanaanResponseData>> {
    return this.sendCommand({ type: 'SAVE_PELAKSANAAN', payload }, KIPAPP_WRITE_TIMEOUT_MS);
  }

  async deletePelaksanaan(payload: DeletePelaksanaanPayload): Promise<KipappBridgeResponse<null>> {
    return this.sendCommand({ type: 'DELETE_PELAKSANAAN', payload }, KIPAPP_WRITE_TIMEOUT_MS);
  }

  async createRkTambahan(payload: CreateRkTambahanPayload): Promise<KipappBridgeResponse<null>> {
    return this.sendCommand({ type: 'CREATE_RK_TAMBAHAN', payload }, KIPAPP_WRITE_TIMEOUT_MS);
  }

  async createIki(payload: CreateIkiPayload): Promise<KipappBridgeResponse<null>> {
    return this.sendCommand({ type: 'CREATE_IKI', payload }, KIPAPP_WRITE_TIMEOUT_MS);
  }

  private async sendCommand<T>(
    request: KipappBridgeRequest,
    timeoutMs = this.timeoutMs,
  ): Promise<KipappBridgeResponse<T>> {
    if (!this.extensionId) {
      return {
        ok: false,
        error: {
          code: 'EXTENSION_UNAVAILABLE',
          message: 'ID ekstensi KIPAPP belum dikonfigurasi.',
        },
      };
    }

    const runtime = this.getRuntime();
    if (!runtime) {
      return {
        ok: false,
        error: {
          code: 'EXTENSION_UNAVAILABLE',
          message: 'Runtime ekstensi Chromium tidak tersedia di peramban ini.',
        },
      };
    }

    return new Promise<KipappBridgeResponse<T>>((resolve) => {
      let settled = false;
      const finish = (response: KipappBridgeResponse<T>) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(response);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          error: {
            code: 'TIMEOUT',
            message: 'Ekstensi KIPAPP tidak merespons dalam batas waktu.',
          },
        });
      }, timeoutMs);

      try {
        runtime.sendMessage(this.extensionId, request, (rawResponse) => {
          if (runtime.lastError) {
            finish({
              ok: false,
              error: {
                code: 'EXTENSION_UNAVAILABLE',
                message: runtime.lastError.message || 'Ekstensi KIPAPP belum terpasang.',
              },
            });
            return;
          }

          if (!isBridgeResponse<T>(rawResponse)) {
            finish({
              ok: false,
              error: {
                code: 'EXTENSION_UNAVAILABLE',
                message: 'Respons ekstensi KIPAPP tidak dikenali.',
              },
            });
            return;
          }

          finish(rawResponse);
        });
      } catch (err) {
        finish({
          ok: false,
          error: {
            code: 'EXTENSION_UNAVAILABLE',
            message: err instanceof Error ? err.message : 'Gagal menghubungi ekstensi KIPAPP.',
          },
        });
      }
    });
  }
}

/**
 * Resolusi implementasi jembatan bawaan:
 * 1. Seam `window.__KINARA_KIPAPP_BRIDGE__` hanya pada mode pengembangan/uji (Playwright E2E / dev).
 * 2. `FakeKipappBridge` saat `config.devFixtureMode` aktif (`NODE_ENV=development` + `NEXT_PUBLIC_KIPAPP_DEV_FIXTURE=true`).
 * 3. `ChromeExtensionKipappBridge` untuk pemakaian normal.
 */
export function resolveDefaultKipappBridge(config: KipappExtensionConfig): KipappBridge {
  if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
    const windowBridge = (window as { __KINARA_KIPAPP_BRIDGE__?: KipappBridge })
      .__KINARA_KIPAPP_BRIDGE__;
    if (windowBridge && typeof windowBridge.ping === 'function') {
      return windowBridge;
    }
  }

  if (config.devFixtureMode) {
    return new FakeKipappBridge({ state: 'connected' });
  }

  return new ChromeExtensionKipappBridge({
    extensionId: config.extensionId,
  });
}
