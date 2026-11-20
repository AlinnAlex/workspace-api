import { Module } from '@nestjs/common';
import { DATABASE_URL } from './prisma.constants.js';
import { PrismaService } from './prisma.service.js';

@Module({
  providers: [
    {
      // Where the URL comes from is decided here, once, and not inside
      // PrismaService. Lesson 5 swaps process.env for validated config.
      provide: DATABASE_URL,
      useFactory: (): string => {
        const url = process.env.DATABASE_URL;
        if (!url) throw new Error('DATABASE_URL is not set');
        return url;
      },
    },
    PrismaService,
  ],
  exports: [PrismaService],
})
export class PrismaModule {}

