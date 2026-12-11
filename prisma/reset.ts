/**
 * Recria o banco LOCAL de exemplo: esvazia as tabelas, aplica o schema e roda o seed.
 * Só existe para o sandbox — não há dado real aqui.
 */
import { $, SQL } from 'bun';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL não definida (copie .env.example para .env)');

const sql = new SQL(url);
const tables: { tablename: string }[] = await sql`
  SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
if (tables.length > 0) {
  await sql.unsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} CASCADE`);
}
await sql.close();

// As tabelas acabaram de ser esvaziadas: o aviso de "perda de dados" não se aplica.
await $`bunx prisma db push --accept-data-loss`;
await $`bun prisma/seed.ts`;
