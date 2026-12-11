import { describe, expect, it } from 'bun:test';
import { CollectionService } from '../src/collection/collection.service';

describe('CollectionService', () => {
  it('coleta todas as contas', async () => {
    const accounts = [
      { id: 'acc_1', handle: '@a', externalId: '1', token: 't1' },
      { id: 'acc_2', handle: '@b', externalId: '2', token: 't2' },
    ];
    const prisma = {
      account: {
        findMany: async () => accounts,
        update: async () => ({}),
      },
      metricSnapshot: { create: async () => ({}) },
    };
    const client = {
      getInsights: async () => ({ followers: 10, reach: 5, impressions: 20 }),
    };

    // biome-ignore lint/suspicious/noExplicitAny: dublês de teste
    const service = new CollectionService(prisma as any, client as any);
    const result = await service.runDaily('2026-12-01');

    expect(result.collected).toBe(2);
  });
});
