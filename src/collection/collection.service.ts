import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SocialGraphClient } from './socialgraph.client';

@Injectable()
export class CollectionService {
  private readonly logger = new Logger(CollectionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly client: SocialGraphClient,
  ) {}

  /** Coleta as métricas do dia `date` (YYYY-MM-DD) de todas as contas. */
  async runDaily(date: string) {
    const accounts = await this.prisma.account.findMany({ orderBy: { id: 'asc' } });

    for (const account of accounts) {
      this.logger.log(`coletando ${account.handle} (token=${account.token})`);

      const data = await this.client.getInsights(account.externalId, account.token, date);

      await this.prisma.metricSnapshot.create({
        data: {
          accountId: account.id,
          date: new Date(date),
          followers: data.followers,
          reach: data.reach,
          impressions: data.impressions,
        },
      });

      await this.prisma.account.update({
        where: { id: account.id },
        data: { lastCollectedAt: new Date() },
      });
    }

    return { collected: accounts.length };
  }

  async listAccounts() {
    return this.prisma.account.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        handle: true,
        clientId: true,
        lastCollectedAt: true,
      },
    });
  }
}
