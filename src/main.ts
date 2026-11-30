import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/config.js';
import { AppLogger } from './logging/app-logger.js';
import { logUnhandledErrors } from './logging/unhandled.errors.js';

async function bootstrap() {
  // Nest logs while it builds the app, before AppLogger exists (AppLogger
  // needs the configuration). bufferLogs holds those lines back until
  // useLogger() installs it, so they come out as JSON too.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(AppLogger));
  logUnhandledErrors();

  const config = app.get(AppConfig);
  await app.listen(config.port);
}
await bootstrap();
