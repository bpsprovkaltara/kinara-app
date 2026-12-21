/**
 * Modul: Service worker background ekstensi Kinara KIPAPP Bridge (v0.1.0).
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

const chromeRuntime = (globalThis as { chrome?: { runtime?: ChromeRuntimeLike } }).chrome?.runtime;
const manifestVersion = chromeRuntime?.getManifest?.().version ?? KIPAPP_EXTENSION_VERSION;

const kipappAdapter = createKipappAdapter();

const handleMessage = createExtensionMessageHandler({
  version: manifestVersion,
  protocolVersion: KIPAPP_BRIDGE_PROTOCOL_VERSION,
  capabilities: [
    'PING',
    'GET_ACTIVE_PROFILE',
    'FETCH_IMPORT_SCOPE',
    'PUSH_PELAKSANAAN_SEGMENT',
  ],
  allowedOrigins: DEFAULT_ALLOWED_KINARA_ORIGINS,
  kipappAdapter,
});

chromeRuntime?.onMessageExternal?.addListener((message, sender, sendResponse) => {
  void handleMessage(message, sender).then(sendResponse);
  // Return true agar Chrome MV3 mempertahankan kanal respons untuk handler async.
  return true;
});
