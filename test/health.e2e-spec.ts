import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Pre-applied in lesson-001-start. Needs the database from compose.yaml
// running (`docker compose up -d --wait`) and a .env file.
describe('GET /health', () => {
  let app: INestApplication<App> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function boot(prisma?: PrismaClient): Promise<INestApplication<App>> {
    let builder = Test.createTestingModule({ imports: [AppModule] });
    if (prisma) {
      builder = builder.overrideProvider(PrismaService).useValue(prisma);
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
    // A real client pointed at a port where nothing listens, so the failure
    // is a real connection error from the real driver, not a mock.
    const unreachable = new PrismaClient({
      adapter: new PrismaPg({
        connectionString:
          'postgresql://workspace:workspace@127.0.0.1:1/workspace',
      }),
    });
    app = await boot(unreachable);

    await request(app.getHttpServer())
      .get('/health')
      .expect(503)
      .expect({ status: 'error', database: 'down' });
  });
});
