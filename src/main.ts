import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/config.js';
import { AppLogger } from './logging/app-logger.js';

async function bootstrap() {
   const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(AppLogger));
  const config = app.get(AppConfig);
  await app.listen(config.port);
}
await bootstrap();
