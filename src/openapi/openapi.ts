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
    .setVersion('1.4.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'random', // Nest says JWT unless told otherwise
      description: 'The token that POST /sessions answers with.',
    })
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'The token that POST /sessions/current/access-token answers with.',
      },
      'accessToken',
    )
    .build();
  const document = SwaggerModule.createDocument(app, config);
  const schemas = {
    ...document.components?.schemas,
    ...problemDetailsSchemas(),
  };
  leaveObjectsOpen(schemas);
  document.components = { ...document.components, schemas };
  return document;
}

/**
 * Zod writes `"additionalProperties": false` on every object it describes:
 * "this object never has any other field". This API adds fields to its
 * responses, so its named schemas, which describe what it
 * answers, don't make that promise. Request bodies are described inline, not
 * here, and keep what their schemas say.
 */
function leaveObjectsOpen(value: unknown): void {
  if (typeof value !== 'object' || value === null) {
    return;
  }
  const node = value as Record<string, unknown>;
  if (node.additionalProperties === false) {
    delete node.additionalProperties;
  }
  for (const child of Object.values(node)) {
    leaveObjectsOpen(child);
  }
}

/**
 * The document as it's written to openapi.json: two-space JSON and a final
 * newline, so a change to the API is a readable diff of a few lines.
 */
export function formatOpenApiDocument(document: OpenAPIObject): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}