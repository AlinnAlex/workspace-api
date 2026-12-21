import type { INestApplication } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { OPENAPI_FILE } from '../src/openapi/openapi.js';
import { createTestApp } from './app.js';

// SPEC section 11: the API publishes its description, without sign-in.
// src/openapi/openapi.spec.ts checks that the committed openapi.json matches
// the code; these check that the running API serves it.
describe('the API description', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the committed openapi.json', async () => {
    const committed: unknown = JSON.parse(await readFile(OPENAPI_FILE, 'utf8'));

    const res = await request(app.getHttpServer())
      .get('/openapi.json')
      .expect(200)
      .expect('Content-Type', /application\/json/);

    expect(res.body).toEqual(committed);
  });

  it('serves a page to read it at /docs', async () => {
    await request(app.getHttpServer())
      .get('/docs')
      .expect(200)
      .expect('Content-Type', /text\/html/);
  });
});
