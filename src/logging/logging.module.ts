import { Module } from '@nestjs/common';
import { AppConfig } from '../config/config.js';
import { ConfigModule } from '../config/config.module.js';
import { AppLogger } from './app-logger.js';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: AppLogger,
      useFactory: (config: AppConfig): AppLogger =>
        new AppLogger({
          // One JSON object per line, for machines to search and filter.
          json: true,
          // The configured level and every level above it.
          logLevels: [config.logLevel],
          // Fields passed as an object (logger.log('message', { status }))
          // go at the top level of the line, next to "message".
          flattenParams: true,
          // A safety net: these keys are masked wherever they appear in a
          // logged object. Text inside the message itself is not.
          redact: ['password', 'token', 'secret', 'authorization', 'cookie'],
        }),
      inject: [AppConfig],
    },
  ],
  exports: [AppLogger],
})
export class LoggingModule {}
