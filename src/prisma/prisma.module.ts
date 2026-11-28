import { Module } from '@nestjs/common';
import { AppConfig } from '../config/config.js';
import { ConfigModule } from '../config/config.module.js';
import { DATABASE_URL } from './prisma.constants.js';
import { PrismaService } from './prisma.service.js';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      // PrismaService still asks for DATABASE_URL and nothing else; only its
      // source changed, from process.env to the checked configuration.
      provide: DATABASE_URL,
      useFactory: (config: AppConfig): string => config.databaseUrl,
      inject: [AppConfig],
    },
    PrismaService,
  ],
  exports: [PrismaService],
})
export class PrismaModule {}
