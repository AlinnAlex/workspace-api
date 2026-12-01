import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { readFile } from 'node:fs/promises';
import { AppModule } from '../app.module.js';
import {
  buildOpenApiDocument,
  formatOpenApiDocument,
  OPENAPI_FILE,
} from './openapi.js';

// The committed openapi.json is the contract clients build against. These
// tests fail when the code describes a different API than the file does, so
// a change to the API can't reach main without its diff in openapi.json.
describe('the OpenAPI document', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // As `npm run openapi` builds it: modules read, no provider created.
    app = await NestFactory.create(AppModule, { preview: true, logger: false });
  });

  afterAll(async () => {
    await app.close();
  });

  it('matches the committed openapi.json (if not: npm run openapi, then commit it)', async () => {
    const generated = formatOpenApiDocument(buildOpenApiDocument(app));
    const committed = await readFile(OPENAPI_FILE, 'utf8');

    expect(generated).toBe(committed);
  });

  it('describes every organization route with a response schema', () => {
    const { paths } = buildOpenApiDocument(app);

    expect(Object.keys(paths).sort()).toEqual([
      '/organizations',
      '/organizations/{slug}',
    ]);
    const success = [
      paths['/organizations']?.post?.responses['201'],
      paths['/organizations/{slug}']?.get?.responses['200'],
      paths['/organizations/{slug}']?.patch?.responses['200'],
    ];
    for (const response of success) {
      expect(response).toMatchObject({
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Organization' },
          },
        },
      });
    }
  });

  it('documents error answers as Problem Details', () => {
    const { paths, components } = buildOpenApiDocument(app);

    expect(paths['/organizations/{slug}']?.get?.responses['404']).toMatchObject(
      {
        content: {
          'application/problem+json': {
            schema: { $ref: '#/components/schemas/ProblemDetails' },
          },
        },
      },
    );
    expect(Object.keys(components?.schemas ?? {}).sort()).toEqual([
      'FieldError',
      'Organization',
      'ProblemDetails',
    ]);
  });
});
