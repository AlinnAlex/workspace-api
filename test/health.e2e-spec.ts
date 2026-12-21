import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './app.js';

describe('GET /health', () => {
  let app: INestApplication<App> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('answers 200 when the database answers', async () => {
    app = await createTestApp();

    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect('Content-Type', /application\/json/)
      .expect({ status: 'ok', database: 'up' });
  });

  it('answers 503, not 500, when the database is unreachable', async () => {
    // A port where nothing listens: the failure is a real connection error
    // from the real driver, not a mock.
    app = await createTestApp({
      env: {
        DATABASE_URL: 'postgresql://workspace:workspace@127.0.0.1:1/workspace',
      },
    });

    await request(app.getHttpServer())
      .get('/health')
      .expect(503)
      .expect({ status: 'error', database: 'down' });
  });

  it('answers 500, not 503, when the check itself is broken', async () => {
    // A bug in our code, not an outage: here a PrismaService that throws a
    // TypeError, as a typo or a missing provider would.
    app = await createTestApp({
      // The app logs this error, as it should. The test causes it on purpose,
      // so it keeps the line out of the test output.
      env: { LOG_LEVEL: 'fatal' },
      override: (builder) =>
        builder.overrideProvider(PrismaService).useValue({
          ping: () =>
            Promise.reject(
              new TypeError(
                "Cannot read properties of undefined (reading '$queryRaw')",
              ),
            ),
        }),
    });

    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(500)
      .expect('Content-Type', /application\/problem\+json/);

    // The monitor learns that something is wrong on our side, and nothing
    // more: the TypeError's text stays in the log.
    expect(JSON.stringify(response.body)).not.toContain('queryRaw');
  });
});
