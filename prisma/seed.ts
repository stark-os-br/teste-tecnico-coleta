import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TOTAL_ACCOUNTS = 60;
const ACCOUNTS_PER_CLIENT = 3;
const CLIENTS = TOTAL_ACCOUNTS / ACCOUNTS_PER_CLIENT; // 20

async function main() {
  await prisma.user.createMany({
    data: [
      { id: 'usr_admin', name: 'Admin', role: 'admin', apiKey: 'key_admin' },
      { id: 'usr_ana', name: 'Ana (gestora)', role: 'gestor', apiKey: 'key_ana' },
      { id: 'usr_bruno', name: 'Bruno (gestor)', role: 'gestor', apiKey: 'key_bruno' },
    ],
  });

  for (let c = 1; c <= CLIENTS; c++) {
    await prisma.client.create({
      data: {
        id: `cli_${String(c).padStart(2, '0')}`,
        name: `Clínica Exemplo ${String(c).padStart(2, '0')}`,
        // cli_01..cli_10 → Ana · cli_11..cli_20 → Bruno
        managerId: c <= CLIENTS / 2 ? 'usr_ana' : 'usr_bruno',
      },
    });
  }

  for (let n = 0; n < TOTAL_ACCOUNTS; n++) {
    const externalId = `178414000${String(n).padStart(5, '0')}`;
    const clientNumber = Math.floor(n / ACCOUNTS_PER_CLIENT) + 1;
    await prisma.account.create({
      data: {
        id: `acc_${String(n).padStart(3, '0')}`,
        clientId: `cli_${String(clientNumber).padStart(2, '0')}`,
        handle: `@clinica_exemplo_${n}`,
        externalId,
        token: `tok_${externalId}`,
        refreshToken: `rt_${externalId}`,
      },
    });
  }

  // Histórico: 14 dias de métricas para o painel ter o que mostrar.
  const today = new Date('2026-11-30T00:00:00Z');
  const rows = [];
  for (let n = 0; n < TOTAL_ACCOUNTS; n++) {
    for (let d = 13; d >= 0; d--) {
      const date = new Date(today.getTime() - d * 86_400_000);
      rows.push({
        accountId: `acc_${String(n).padStart(3, '0')}`,
        date,
        followers: 1000 + n * 37 + (13 - d) * 5,
        reach: 200 + ((n * 13 + d * 7) % 900),
        impressions: 400 + ((n * 29 + d * 11) % 2500),
      });
    }
  }
  await prisma.metricSnapshot.createMany({ data: rows });

  console.log(`Seed: 3 usuários, ${CLIENTS} clientes, ${TOTAL_ACCOUNTS} contas, ${rows.length} snapshots de histórico.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
