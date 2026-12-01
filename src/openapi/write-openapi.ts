import { NestFactory } from '@nestjs/core';
import { writeFile } from 'node:fs/promises';
import { AppModule } from '../app.module.js';
import {
  buildOpenApiDocument,
  formatOpenApiDocument,
  OPENAPI_FILE,
} from './openapi.js';

// `npm run openapi`: writes the OpenAPI document to openapi.json, to be
// committed with the change that changed it.
//
// preview: Nest reads the modules and controllers but creates no provider, so
// nothing connects to the database and no configuration is read.
const app = await NestFactory.create(AppModule, {
  preview: true,
  logger: false,
});
await writeFile(OPENAPI_FILE, formatOpenApiDocument(buildOpenApiDocument(app)));
await app.close();