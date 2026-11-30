import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { DATABASE_URL } from '../src/prisma/prisma.constants.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Needs the database from compose.yaml running (`docker compose up -d --wait`)
// and a .env file.
describe('GET /health', () => {
  let app: INestApplication<App> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  // Boots the whole app. With `databaseUrl`, the real PrismaService is built
  // as usual, but Nest hands it this URL instead of the one from .env.
  async function boot(databaseUrl?: string): Promise<INestApplication<App>> {
    let builder = Test.createTestingModule({ imports: [AppModule] });
    if (databaseUrl) {
      builder = builder.overrideProvider(DATABASE_URL).useValue(databaseUrl);
    }
    const moduleRef = await builder.compile();
    const nestApp = moduleRef.createNestApplication<INestApplication<App>>({
      logger: false,
    });
    await nestApp.init();
    return nestApp;
  }

  it('answers 200 when the database answers', async () => {
    app = await boot();

    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect('Content-Type', /application\/json/)
      .expect({ status: 'ok', database: 'up' });
  });

  it('answers 503, not 500, when the database is unreachable', async () => {
    // A port where nothing listens: the failure is a real connection error
    // from the real driver, not a mock.
    app = await boot('postgresql://workspace:workspace@127.0.0.1:1/workspace');

    await request(app.getHttpServer())
      .get('/health')
      .expect(503)
      .expect({ status: 'error', database: 'down' });
  });

  it('answers 500, not 503, when the check itself is broken', async () => {
    // A bug in our code, not an outage: here a PrismaService that throws a
    // TypeError, as a typo or a missing provider would.
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({
        ping: () =>
          Promise.reject(
            new TypeError(
              "Cannot read properties of undefined (reading '$queryRaw')",
            ),
          ),
      })
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>({
      logger: false,
    });
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(500)
      .expect('Content-Type', /application\/problem\+json/);

    // The monitor learns that something is wrong on our side, and nothing
    // more: the TypeError's text stays in the log.
    expect(JSON.stringify(response.body)).not.toContain('queryRaw');
  });
});
