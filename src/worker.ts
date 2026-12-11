import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { AppModule } from './app.module';
import { CollectionService } from './collection/collection.service';

/**
 * Worker: agenda a coleta diária às 6h (horário de Brasília) e a executa.
 * Em produção roda em mais de uma réplica.
 */
async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const collection = app.get(CollectionService);

  const connection = new IORedis(process.env.REDIS_URL ?? 'redis://127.0.0.1:56379', {
    maxRetriesPerRequest: null,
  });

  const queue = new Queue('collection', { connection });
  await queue.upsertJobScheduler(
    'daily-collection',
    { pattern: '0 6 * * *', tz: 'America/Sao_Paulo' },
    { name: 'run-daily' },
  );

  new Worker(
    'collection',
    async () => {
      const date = new Date().toISOString().slice(0, 10);
      return collection.runDaily(date);
    },
    { connection },
  );

  console.log('Worker de coleta no ar.');
}

main();
