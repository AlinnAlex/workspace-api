import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { SchemaObject } from '@nestjs/swagger';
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
      '/sessions',
      '/sessions/current',
      '/sessions/current/access-token',
      '/users',
      '/users/me',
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
      'AccessToken',
      'FieldError',
      'NewSession',
      'Organization',
      'ProblemDetails',
      'Session',
      'User',
    ]);
  });

  // Every answer a route can give, and no other. A 400 documented on the
  // GET, or a PATCH without its 404, fails here, though the drift test above
  // would still pass.
  it('documents exactly the answers each route can give', () => {
    const { paths } = buildOpenApiDocument(app);
    const answers = (operation?: { responses: object }) =>
      Object.keys(operation?.responses ?? {}).sort();

    expect(answers(paths['/organizations']?.post)).toEqual([
      '201',
      '400',
      '409',
    ]);
    expect(answers(paths['/organizations/{slug}']?.get)).toEqual([
      '200',
      '404',
    ]);
    expect(answers(paths['/organizations/{slug}']?.patch)).toEqual([
      '200',
      '400',
      '404',
    ]);
    // No 409: it would tell anyone which emails have an account.
    expect(answers(paths['/users']?.post)).toEqual(['202', '400']);
    expect(answers(paths['/sessions']?.post)).toEqual(['201', '400', '401']);
    expect(answers(paths['/sessions/current']?.get)).toEqual(['200', '401']);
    expect(answers(paths['/sessions/current/access-token']?.post)).toEqual([
      '200',
      '401',
    ]);
    expect(answers(paths['/users/me']?.get)).toEqual(['200', '401']);
  });

  it('says which routes need which token, and how to send it', () => {
    const { paths, components } = buildOpenApiDocument(app);

    expect(components?.securitySchemes).toMatchObject({
      bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'random' },
      accessToken: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    });
    expect(paths['/sessions/current']?.get?.security).toEqual([{ bearer: [] }]);
    expect(paths['/sessions/current/access-token']?.post?.security).toEqual([
      { bearer: [] },
    ]);
    expect(paths['/users/me']?.get?.security).toEqual([{ accessToken: [] }]);
    expect(paths['/sessions']?.post?.security).toBeUndefined();
  });

  it("describes an organization's description and time zone", () => {
    const { components } = buildOpenApiDocument(app);

    // A description can be null and is always there: a client never has to
    // tell "null" from "missing".
    expect(components?.schemas?.Organization).toMatchObject({
      properties: {
        description: { type: 'string', nullable: true },
        timezone: { type: 'string' },
      },
      required: expect.arrayContaining(['description', 'timezone']),
    });
  });

  // What the document promises is what clients may rely on, so it
  // promises only what the API will keep.
  describe('promises only what the API will keep', () => {
    it('keeps pointer and detail in every field error, next to the code', () => {
      const { components } = buildOpenApiDocument(app);

      expect(components?.schemas?.FieldError).toMatchObject({
        required: ['pointer', 'code', 'detail'],
      });
    });

    it('leaves objects open, so a field can be added later', () => {
      const { components } = buildOpenApiDocument(app);

      for (const schema of Object.values(components?.schemas ?? {})) {
        expect(schema).not.toHaveProperty('additionalProperties', false);
      }
    });

    it('declares the lists that will grow as open', () => {
      const { components } = buildOpenApiDocument(app);
      const schemas = components?.schemas ?? {};

      const plan = (schemas.Organization as SchemaObject).properties?.plan;
      const code = (schemas.FieldError as SchemaObject).properties?.code;
      for (const property of [plan, code]) {
        expect(property).not.toHaveProperty('enum');
        expect(property).toHaveProperty('x-extensible-enum');
      }
    });
  });
});
