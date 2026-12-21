import type { INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { AppLogger } from './logging/app-logger.js';
import { buildOpenApiDocument } from './openapi/openapi.js';

/**
 * Everything the app needs that a module can't declare. main.ts calls it
 * before the app listens, and the end-to-end tests call it on the app they
 * build (test/app.ts), so the app the tests check is the app that runs.
 * A line here is checked by every end-to-end test; a line in main.ts by none.
 *
 * Use a module where one will do: a guard, pipe, interceptor or filter is an
 * APP_ provider, and middleware goes in configure() (lesson 4).
 */
export function setUpApp(app: INestApplication): void {
  app.useLogger(app.get(AppLogger));

  // The API's description, generated from the code: browse it at /docs, or
  // download it from /openapi.json (lesson 13).
  SwaggerModule.setup('docs', app, () => buildOpenApiDocument(app), {
    jsonDocumentUrl: 'openapi.json',
  });
}
