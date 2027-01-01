import {
  Module,
  StandardSchemaValidationPipe,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AccessLogMiddleware } from './common/access-log.middleware.js';
import { ConfigModule } from './config/config.module.js';
import { HealthModule } from './health/health.module.js';
import { LoggingModule } from './logging/logging.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { RequestContextMiddleware } from './logging/request-context.middleware.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProblemDetailsFilter } from './common/problem-details.filter.js';
import { RequestValidationException } from './common/problem-details.js';
import { UsersModule } from './users/users.module.js';
import { SessionsModule } from './sessions/sessions.module.js';

@Module({
  // ConfigModule and LoggingModule are here for main.ts, which reads the port
  // and the logger from them.
  imports: [
    ConfigModule,
    LoggingModule,
    PrismaModule,
    HealthModule,
    OrganizationsModule,
    UsersModule,
    SessionsModule
  ],
  providers: [
    // Checks every parameter that declares a schema, such as
    // `@Body({ schema })`, and answers 400 listing every problem. A parameter
    // without a schema passes through unchecked.
        {
      provide: APP_PIPE,
      useValue: new StandardSchemaValidationPipe({
        // Keep each problem with its path, for the `errors` of the response.
        exceptionFactory: (issues) => new RequestValidationException(issues),
      }),
    },

    { provide: APP_FILTER, useClass: ProblemDetailsFilter }
  ],
})
export class AppModule implements NestModule {
  // Middleware is registered in code, not in main.ts, so every app built from
  // AppModule has it: the real one and the one the e2e tests build.
  configure(consumer: MiddlewareConsumer): void {
    // In this order: the request context must exist before anything logs.
    consumer
      .apply(RequestContextMiddleware, AccessLogMiddleware)
      .forRoutes('*');
  }
}

