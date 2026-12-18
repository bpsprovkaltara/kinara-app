import { describe, expect, it } from 'bun:test';
import { menaraSyncRequestSchema, menaraUnitMappingsSchema } from '@/shared/validations/menara-sync.validation';

describe('Menara integration HTTP contract', () => {
  it('menerima incremental dan snapshot dengan konfirmasi eksplisit', () => {
    expect(menaraSyncRequestSchema.safeParse({ mode: 'incremental' }).success).toBe(true);
    expect(menaraSyncRequestSchema.safeParse({ mode: 'snapshot', dryRun: true }).success).toBe(true);
    expect(menaraSyncRequestSchema.safeParse({ mode: 'snapshot', confirm: true }).success).toBe(true);
  });

  it('menolak snapshot live tanpa confirm serta field asing', () => {
    expect(menaraSyncRequestSchema.safeParse({ mode: 'snapshot' }).success).toBe(false);
    expect(menaraSyncRequestSchema.safeParse({ mode: 'incremental', dryRun: true }).success).toBe(false);
    expect(menaraSyncRequestSchema.safeParse({ mode: 'incremental', secret: 'leak' }).success).toBe(false);
  });

  it('menerima mapping eksplisit dan menolak pasangan kosong/asing', () => {
    const valid = { mappings: [{ menaraUnitKerjaId: 'source-1', unitKerjaId: '774f3e68-49ee-45ac-aaf2-74a727f1e3ca' }] };
    expect(menaraUnitMappingsSchema.safeParse(valid).success).toBe(true);
    expect(menaraUnitMappingsSchema.safeParse({ mappings: [] }).success).toBe(false);
    expect(menaraUnitMappingsSchema.safeParse({ ...valid, extra: true }).success).toBe(false);
    expect(menaraUnitMappingsSchema.safeParse({ mappings: [valid.mappings[0], valid.mappings[0]] }).success).toBe(false);
  });
});
