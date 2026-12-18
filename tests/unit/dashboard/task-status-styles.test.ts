import { describe, expect, it } from 'bun:test';
import { StatusAktivitas } from '@/infrastructure/database/prisma/generated-client';
import { taskStatusStyles } from '@/presentation/components/dashboard/dashboard-data';

describe('taskStatusStyles', () => {
  it.each(Object.values(StatusAktivitas))('punya gaya untuk status %s', (status) => {
    expect(taskStatusStyles[status]?.border).toEqual(expect.any(String));
  });
});
