import { BadRequestException, Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { type AuthUser, CurrentUser } from '../auth/auth.guard';
import { PrismaService } from '../prisma/prisma.service';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

@Controller()
export class ClientsController {
  constructor(private readonly prisma: PrismaService) {}

  /** Clientes visíveis para o usuário: admin vê todos; gestor vê a própria carteira. */
  @Get('clients')
  async list(@CurrentUser() user: AuthUser) {
    return this.prisma.client.findMany({
      where: user.role === 'admin' ? {} : { managerId: user.id },
      orderBy: { id: 'asc' },
      select: { id: true, name: true, managerId: true },
    });
  }

  /** Métricas diárias somadas das contas do cliente, num intervalo de dias. */
  @Get('clients/:id/metrics')
  async metrics(@Param('id') id: string, @Query('from') from: string, @Query('to') to: string) {
    if (!DAY.test(from ?? '') || !DAY.test(to ?? '')) {
      throw new BadRequestException('from e to são obrigatórios (YYYY-MM-DD)');
    }
    const client = await this.prisma.client.findUnique({ where: { id } });
    if (!client) throw new NotFoundException();

    const rows = await this.prisma.metricSnapshot.groupBy({
      by: ['date'],
      where: { account: { clientId: id }, date: { gte: new Date(from), lte: new Date(to) } },
      _sum: { followers: true, reach: true, impressions: true },
      orderBy: { date: 'asc' },
    });

    return {
      client: { id: client.id, name: client.name },
      days: rows.map((r) => ({
        date: r.date.toISOString().slice(0, 10),
        followers: r._sum.followers ?? 0,
        reach: r._sum.reach ?? 0,
        impressions: r._sum.impressions ?? 0,
      })),
    };
  }

  /** Detalhe de uma conta (usado na tela de "reconectar conta"). */
  @Get('accounts/:id')
  async account(@Param('id') id: string) {
    const account = await this.prisma.account.findUnique({
      where: { id },
      include: { client: true },
    });
    if (!account) throw new NotFoundException();
    return account;
  }
}
