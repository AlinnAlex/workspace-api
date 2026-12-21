import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setUpApp } from './app.setup.js';
import { AppConfig } from './config/config.js';
import { logUnhandledErrors } from './logging/unhandled.errors.js';

async function bootstrap() {
  // Nest logs while it builds the app, before AppLogger exists (AppLogger
  // needs the configuration). bufferLogs holds those lines back until
  // setUpApp() installs it, so they come out as JSON too.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  setUpApp(app);

  // About the process, not the app: in a test, the test runner owns the
  // process, so this stays here.
  logUnhandledErrors();

  const config = app.get(AppConfig);
  await app.listen(config.port);
}
await bootstrap();
