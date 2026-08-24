/**
 * Modul: Port pengiriman push notification.
 * Tanggung jawab: Menjaga core bebas dari Firebase dan detail device token.
 */

export type PushNotificationMessage = {
  title: string;
  body: string;
};

export type SendPushNotificationInput = {
  pegawaiIds: string[];
  notification: PushNotificationMessage;
  /** FCM hanya menerima pasangan string pada data payload. */
  data: Readonly<Record<string, string>>;
};

/** Ringkasan agregat yang aman untuk log dan response internal. */
export type PushNotificationSummary = {
  targeted: number;
  sent: number;
  failed: number;
  removed: number;
};

/** Port outbound push notification untuk perangkat milik sekumpulan pegawai. */
export interface IPushNotificationSender {
  sendToPegawaiIds(input: SendPushNotificationInput): Promise<PushNotificationSummary>;
}
