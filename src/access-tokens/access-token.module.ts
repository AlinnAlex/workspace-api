import { Module } from '@nestjs/common';
import { ConfigModule } from '../config/config.module.js';
import { AccessTokensService } from './access-tokens.service.js';

@Module({
  imports: [ConfigModule],
  providers: [AccessTokensService],
  exports: [AccessTokensService],
})
export class AccessTokensModule {}
