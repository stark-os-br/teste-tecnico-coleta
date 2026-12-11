import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { CollectionService } from '../collection/collection.service';

/**
 * Roda a coleta de um dia e sai quando terminar.
 *
 *   bun run collect --date=2026-12-01
 */
async function main() {
  const arg = process.argv.find((a) => a.startsWith('--date='));
  const date = arg ? arg.slice('--date='.length) : new Date().toISOString().slice(0, 10);

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['log', 'error', 'warn'] });
  const result = await app.get(CollectionService).runDaily(date);
  console.log('Coleta concluída:', result);
  await app.close();
}

main().catch((e) => {
  console.error('Coleta falhou:', e);
  process.exit(1);
});
