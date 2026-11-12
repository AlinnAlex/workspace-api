import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// @Global: every module can inject PrismaService without importing this
// module. Lesson 2 discusses when that is (and isn't) a good idea.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
