import { describe, expect, it, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import type { IDeviceTokenRepository } from '@/core/repositories/IDeviceTokenRepository';
import { RegisterDeviceTokenUseCase } from '@/core/use-cases/device-token/RegisterDeviceToken';
import { DeleteDeviceTokenUseCase } from '@/core/use-cases/device-token/DeleteDeviceToken';
import { isErr, isOk } from '@/shared-kernel/result';
import { assertErr, assertOk } from '../../utils/result-assertions';
import { PrismaDeviceTokenRepository } from '@/infrastructure/database/repositories/PrismaDeviceTokenRepository';
import {
  DeleteDeviceTokenSchema,
  RegisterDeviceTokenSchema,
} from '@/shared/validations/device-token.validation';

function repositoryMock(): IDeviceTokenRepository {
  return {
    upsertForPegawai: vi.fn(),
    deleteOwnedToken: vi.fn(),
  };
}

describe('RegisterDeviceTokenUseCase', () => {
  it('memindahkan kepemilikan token lewat upsert dan tidak mengembalikan token', async () => {
    const repository = repositoryMock();
    const updatedAt = new Date('2026-07-19T00:00:00.000Z');
    mocked(repository.upsertForPegawai).mockResolvedValue({
      id: 'device-token-id',
      platform: 'ANDROID',
      updatedAt,
    });

    const result = await new RegisterDeviceTokenUseCase(repository).execute({
      pegawaiId: 'pegawai-baru',
      token: 'fcm-token-rahasia',
      platform: 'ANDROID',
    });

    expect(repository.upsertForPegawai).toHaveBeenCalledWith({
      pegawaiId: 'pegawai-baru',
      token: 'fcm-token-rahasia',
      platform: 'ANDROID',
    });
    expect(isOk(result)).toBe(true);
    assertOk(result);
    expect(result.value).toEqual({ id: 'device-token-id', platform: 'ANDROID', updatedAt });
    expect(result.value).not.toHaveProperty('token');
  });
});

describe('DeleteDeviceTokenUseCase', () => {
  it('menghapus token hanya dalam scope pegawai session', async () => {
    const repository = repositoryMock();
    mocked(repository.deleteOwnedToken).mockResolvedValue(true);

    const result = await new DeleteDeviceTokenUseCase(repository).execute({
      pegawaiId: 'pegawai-session',
      token: 'fcm-token-rahasia',
    });

    expect(repository.deleteOwnedToken).toHaveBeenCalledWith({
      pegawaiId: 'pegawai-session',
      token: 'fcm-token-rahasia',
    });
    expect(isOk(result) && result.value).toEqual({ deleted: true });
  });

  it('mengembalikan deleted false tanpa membocorkan kepemilikan token lain', async () => {
    const repository = repositoryMock();
    mocked(repository.deleteOwnedToken).mockResolvedValue(false);

    const result = await new DeleteDeviceTokenUseCase(repository).execute({
      pegawaiId: 'pegawai-session',
      token: 'token-milik-orang-lain',
    });

    expect(isOk(result) && result.value).toEqual({ deleted: false });
  });

  it('membungkus kegagalan repository sebagai domain error tanpa token', async () => {
    const repository = repositoryMock();
    mocked(repository.deleteOwnedToken).mockRejectedValue(new Error('database unavailable'));

    const result = await new DeleteDeviceTokenUseCase(repository).execute({
      pegawaiId: 'pegawai-session',
      token: 'token-yang-tidak-boleh-bocor',
    });

    expect(isErr(result)).toBe(true);
    assertErr(result);
    expect(result.error.message).toBe('Gagal mencabut perangkat');
    expect(result.error.message).not.toContain('token-yang-tidak-boleh-bocor');
  });
});

describe('PrismaDeviceTokenRepository', () => {
  it('upsert memakai token unik, memindahkan pegawai, dan memilih kolom aman', async () => {
    const updatedAt = new Date('2026-07-19T00:00:00.000Z');
    const upsert = vi.fn().mockResolvedValue({
      id: 'device-token-id',
      platform: 'ANDROID',
      updatedAt,
    });
    const repository = new PrismaDeviceTokenRepository({
      deviceToken: { upsert },
    } as never);

    const result = await repository.upsertForPegawai({
      pegawaiId: 'pegawai-baru',
      token: 'fcm-token-rahasia',
      platform: 'ANDROID',
    });

    expect(upsert).toHaveBeenCalledWith({
      where: { token: 'fcm-token-rahasia' },
      create: {
        pegawaiId: 'pegawai-baru',
        token: 'fcm-token-rahasia',
        platform: 'ANDROID',
      },
      update: { pegawaiId: 'pegawai-baru', platform: 'ANDROID' },
      select: { id: true, platform: true, updatedAt: true },
    });
    expect(result).not.toHaveProperty('token');
  });

  it('deleteMany menyertakan pegawaiId dan token dalam satu scope', async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const repository = new PrismaDeviceTokenRepository({
      deviceToken: { deleteMany },
    } as never);

    await expect(repository.deleteOwnedToken({
      pegawaiId: 'pegawai-session',
      token: 'fcm-token-rahasia',
    })).resolves.toBe(true);

    expect(deleteMany).toHaveBeenCalledWith({
      where: { pegawaiId: 'pegawai-session', token: 'fcm-token-rahasia' },
    });
  });
});

describe('validasi device token', () => {
  it('menerima payload Android yang sesuai kontrak', () => {
    expect(RegisterDeviceTokenSchema.safeParse({
      token: 'fcm-token',
      platform: 'ANDROID',
    }).success).toBe(true);
  });

  it.each([
    { token: '', platform: 'ANDROID' },
    { token: 'x'.repeat(2049), platform: 'ANDROID' },
    { token: 'fcm-token', platform: 'IOS' },
    { token: 'fcm-token', platform: 'ANDROID', pegawaiId: 'injected' },
  ])('menolak payload registrasi di luar kontrak', (payload) => {
    expect(RegisterDeviceTokenSchema.safeParse(payload).success).toBe(false);
  });

  it('menolak field tambahan pada payload delete', () => {
    expect(DeleteDeviceTokenSchema.safeParse({
      token: 'fcm-token',
      pegawaiId: 'injected',
    }).success).toBe(false);
  });
});
