import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';
import { problemDetailsSchemas } from '../common/api-problem-response.js';

/** Where the document is kept in the repository, next to package.json. */
export const OPENAPI_FILE = 'openapi.json';


/**
 * The OpenAPI document of the API, generated from the code: the routes Nest
 * knows, the schemas the controllers declare, and the responses their
 * decorators document. Needs the app built, not running: no database, no
 * listening port.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Workspace API')
    .setDescription('Organizations, members and tasks of a team workspace.')
    // The version of this description. Lesson 14 decides what changes it.
    .setVersion('0.1.0')
    .build();
      const document = SwaggerModule.createDocument(app, config);
  document.components = {
    ...document.components,
    schemas: { ...document.components?.schemas, ...problemDetailsSchemas() },
  };
  return document;
}

/**
 * The document as it's written to openapi.json: two-space JSON and a final
 * newline, so a change to the API is a readable diff of a few lines.
 */
export function formatOpenApiDocument(document: OpenAPIObject): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}