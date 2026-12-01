import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/config.js';
import { AppLogger } from './logging/app-logger.js';
import { logUnhandledErrors } from './logging/unhandled.errors.js';
import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApiDocument } from './openapi/openapi.js';

async function bootstrap() {
  // Nest logs while it builds the app, before AppLogger exists (AppLogger
  // needs the configuration). bufferLogs holds those lines back until
  // useLogger() installs it, so they come out as JSON too.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(AppLogger));
  logUnhandledErrors();

  // The API's description, generated from the code: browse it at /docs, or
  // download it from /openapi.json. Routes, not middleware or an enhancer,
  // so it's set up on the app here.
  SwaggerModule.setup('docs', app, () => buildOpenApiDocument(app), {
    jsonDocumentUrl: 'openapi.json',
  });

  const config = app.get(AppConfig);
  await app.listen(config.port);
}
await bootstrap();
