import { describe, expect, it, mock } from 'bun:test';
import { createKirimUlangNotifier } from '@/application/services/kipapp/kirim-ulang-notifier';

function setup(pegawaiIds: string[] | Error) {
  const inApp = { notifyPegawaiById: mock(async (_id: string, _payload: unknown) => undefined) };
  const push = { sendToPegawaiIds: mock(async (_input: unknown) => undefined) };
  const logError = mock(() => undefined);
  const findPegawaiPerluKirimUlang = async () => {
    if (pegawaiIds instanceof Error) throw pegawaiIds;
    return pegawaiIds;
  };
  const notify = createKirimUlangNotifier({
    kirim: { findPegawaiPerluKirimUlang }, inApp, push, logError,
  } as never);
  return { notify, inApp, push, logError };
}

describe('createKirimUlangNotifier', () => {
  it('memberi tahu setiap pengirim di aplikasi dan lewat push', async () => {
    const { notify, inApp, push } = setup(['p1', 'p2']);
    await notify('a1');
    expect(inApp.notifyPegawaiById.mock.calls.map(([id]) => id)).toEqual(['p1', 'p2']);
    expect(push.sendToPegawaiIds).toHaveBeenCalledTimes(1);
  });

  it('diam bila tidak ada yang perlu kirim ulang', async () => {
    const { notify, inApp, push } = setup([]);
    await notify('a1');
    expect(inApp.notifyPegawaiById).not.toHaveBeenCalled();
    expect(push.sendToPegawaiIds).not.toHaveBeenCalled();
  });

  it('kegagalan kanal atau pembacaan dicatat, tidak dilempar ke penolakan bukti', async () => {
    const kanal = setup(['p1']);
    kanal.push.sendToPegawaiIds.mockRejectedValueOnce(new Error('push mati'));
    await kanal.notify('a1');
    expect(kanal.inApp.notifyPegawaiById).toHaveBeenCalledTimes(1);
    expect(kanal.logError).toHaveBeenCalledTimes(1);

    const baca = setup(new Error('db mati'));
    await baca.notify('a1');
    expect(baca.logError).toHaveBeenCalledTimes(1);
  });
});
