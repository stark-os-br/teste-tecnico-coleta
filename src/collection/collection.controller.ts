import { Controller, Get } from '@nestjs/common';
import { CollectionService } from './collection.service';

@Controller('collection')
export class CollectionController {
  constructor(private readonly collection: CollectionService) {}

  @Get('accounts')
  accounts() {
    return this.collection.listAccounts();
  }
}
