import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { AccessLogMiddleware } from './common/access-log.middleware.js';
import { ConfigModule } from './config/config.module.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { LoggingModule } from './logging/logging-module.js';
import { RequestContextMiddleware } from './logging/request-context.middleware.js';

@Module({
  // ConfigModule is here for main.ts, which reads the port from it.
  imports: [ConfigModule, PrismaModule, HealthModule, LoggingModule],
})
export class AppModule implements NestModule {
  // Middleware is registered in code, not in main.ts, so every app built from
  // AppModule has it: the real one and the one the e2e tests build.
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware, AccessLogMiddleware).forRoutes('*');
  }
}
