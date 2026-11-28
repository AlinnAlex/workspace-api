import { Module } from '@nestjs/common';
import { AppConfig, loadConfig } from './config.js';

@Module({
  providers: [
    {
      // The only place in the app that reads process.env. Nest builds this
      // provider while the app starts, so a bad environment stops the boot.
      provide: AppConfig,
      // oxlint-disable-next-line node/no-process-env
      useFactory: (): AppConfig => loadConfig(process.env),
    },
  ],
  exports: [AppConfig],
})
export class ConfigModule {}
