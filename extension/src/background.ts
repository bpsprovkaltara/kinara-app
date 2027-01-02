/**
 * Modul: Service worker background ekstensi Kinara KIPAPP Bridge (v0.3.0).
 * Tanggung jawab: Mendaftarkan listener `chrome.runtime.onMessageExternal`
 * ke handler pesan allowlist (headless, tanpa popup, tanpa kredensial Kinara).
 */

import {
  DEFAULT_ALLOWED_KINARA_ORIGINS,
  KIPAPP_BRIDGE_PROTOCOL_VERSION,
  KIPAPP_EXTENSION_VERSION,
} from '../../src/shared/kipapp-bridge/protocol';
import { createKipappAdapter } from './kipapp-adapter';
import {
  createExtensionMessageHandler,
  type ExtensionMessageSender,
} from './message-handler';
import {
  createKipappSession,
  watchKipappAuth,
  type SendHeadersEvent,
  type SessionStorageArea,
} from './kipapp-session';

interface ChromeRuntimeLike {
  getManifest?: () => { version?: string };
  onMessageExternal?: {
    addListener: (
      listener: (
        message: unknown,
        sender: ExtensionMessageSender,
        sendResponse: (response: unknown) => void,
      ) => boolean | void,
    ) => void;
  };
}

const chromeApi = (
  globalThis as unknown as {
    chrome: {
      runtime?: ChromeRuntimeLike;
      storage: { session: SessionStorageArea };
      webRequest: { onSendHeaders: SendHeadersEvent };
    };
  }
).chrome;
const chromeRuntime = chromeApi.runtime;
const manifestVersion = chromeRuntime?.getManifest?.().version ?? KIPAPP_EXTENSION_VERSION;

const session = createKipappSession(chromeApi.storage.session);
// Didaftarkan sinkron di tingkat atas agar Chrome membangunkan service worker saat KIPAPP dipakai.
watchKipappAuth(chromeApi.webRequest.onSendHeaders, session);

const kipappAdapter = createKipappAdapter({ session });

const handleMessage = createExtensionMessageHandler({
  version: manifestVersion,
  protocolVersion: KIPAPP_BRIDGE_PROTOCOL_VERSION,
  capabilities: [
    'PING',
    'GET_ACTIVE_PROFILE',
    'FETCH_IMPORT_SCOPE',
    'FETCH_OWN_SKP',
    'LIST_PELAKSANAAN',
    'SAVE_PELAKSANAAN',
    'DELETE_PELAKSANAAN',
    'CREATE_RK_TAMBAHAN',
    'CREATE_IKI',
  ],
  allowedOrigins: DEFAULT_ALLOWED_KINARA_ORIGINS,
  kipappAdapter,
});

chromeRuntime?.onMessageExternal?.addListener((message, sender, sendResponse) => {
  void handleMessage(message, sender).then(sendResponse);
  // Return true agar Chrome MV3 mempertahankan kanal respons untuk handler async.
  return true;
});
