import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { AccessLogMiddleware } from './common/access-log.middleware.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule } from './config/config.module.js';

@Module({
  imports: [PrismaModule, HealthModule, ConfigModule],
})
export class AppModule implements NestModule {
  // Middleware is registered in code, not in main.ts, so every app built from
  // AppModule has it: the real one and the one the e2e tests build.
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AccessLogMiddleware).forRoutes('*');
  }
}
