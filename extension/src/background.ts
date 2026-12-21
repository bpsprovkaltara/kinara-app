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

const handleMessage = createExtensionMessageHandler({
  version: manifestVersion,
  protocolVersion: KIPAPP_BRIDGE_PROTOCOL_VERSION,
  capabilities: ['PING'],
  allowedOrigins: DEFAULT_ALLOWED_KINARA_ORIGINS,
});

chromeRuntime?.onMessageExternal?.addListener((message, sender, sendResponse) => {
  const response = handleMessage(message, sender);
  sendResponse(response);
  return false;
});
