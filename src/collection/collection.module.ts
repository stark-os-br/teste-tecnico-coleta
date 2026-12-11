import { Module } from '@nestjs/common';
import { CollectionController } from './collection.controller';
import { CollectionService } from './collection.service';
import { SocialGraphClient } from './socialgraph.client';

@Module({
  controllers: [CollectionController],
  providers: [SocialGraphClient, CollectionService],
  exports: [CollectionService],
})
export class CollectionModule {}
